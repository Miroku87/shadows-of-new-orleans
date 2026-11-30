#!/bin/bash

# Project: shadows-of-new-orleans
# SSH Stage Script (SCP tarball into pending dir, NO atomic swap)
#
# Uploads a deployment tarball into a remote "pending" directory and stops there.
# The atomic swap is performed later by the remote cron script (deferred-swap.sh).
# Supports two modes:
#   - "full": tarball of the whole deploy package (node_modules preserved on swap)
#   - "build": tarball of build/ only (faster, for code-only changes)
# The swap time goes into the tarball name: SWAP_AT if given, else the next DEFAULT_TIME.

set -e

# Source SSH helper functions
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "${SCRIPT_DIR}/ssh-helpers.sh"

# Arguments
SSH_HOST=$1
SSH_USER=$2
SSH_PASS=$3
REMOTE_DIR=$4
DEPLOY_MODE=$5
LOCAL_DEPLOY_DIR=${6:-./deploy}
SWAP_AT=${7:-}
DEFAULT_TIME=${8:-05:30}

# Validate arguments
# SSH_PASS may be empty when the key needs no passphrase (or is in an agent)
if [ -z "$SSH_HOST" ] || [ -z "$SSH_USER" ] || \
   [ -z "$REMOTE_DIR" ] || [ -z "$DEPLOY_MODE" ]; then
    echo -e "${RED}Error: Missing required arguments${NC}"
    echo "Usage: $0 <ssh_host> <ssh_user> <ssh_pass> <remote_dir> <full|build> [local_deploy_dir] [swap_at] [default_time]"
    exit 1
fi

# Validate deploy mode
if [ "$DEPLOY_MODE" != "full" ] && [ "$DEPLOY_MODE" != "build" ]; then
    echo -e "${RED}Error: DEPLOY_MODE must be 'full' or 'build'${NC}"
    exit 1
fi

# Validate local deploy directory
if [ ! -d "$LOCAL_DEPLOY_DIR" ]; then
    echo -e "${RED}Error: Local deploy directory not found: ${LOCAL_DEPLOY_DIR}${NC}"
    echo "Run 'make build' first to create the deploy package"
    exit 1
fi

if [ ! -d "$LOCAL_DEPLOY_DIR/build" ]; then
    echo -e "${RED}Error: build/ directory not found in ${LOCAL_DEPLOY_DIR}${NC}"
    exit 1
fi

# Resolve the due epoch: explicit SWAP_AT, otherwise the next DEFAULT_TIME occurrence
NOW_EPOCH=$(date +%s)
if [ -n "$SWAP_AT" ]; then
    if ! DUE_EPOCH=$(date -d "$SWAP_AT" +%s 2>/dev/null); then
        echo -e "${RED}Error: invalid SWAP_AT '${SWAP_AT}' (e.g. \"2026-10-13 14:00\")${NC}"
        exit 1
    fi
    if [ "$DUE_EPOCH" -le "$NOW_EPOCH" ]; then
        echo -e "${RED}Error: SWAP_AT '${SWAP_AT}' is in the past${NC}"
        exit 1
    fi
else
    if ! DUE_EPOCH=$(date -d "today ${DEFAULT_TIME}" +%s 2>/dev/null); then
        echo -e "${RED}Error: invalid default swap time '${DEFAULT_TIME}'${NC}"
        exit 1
    fi
    if [ "$DUE_EPOCH" -le "$NOW_EPOCH" ]; then
        DUE_EPOCH=$(date -d "tomorrow ${DEFAULT_TIME}" +%s)
    fi
fi
DUE_LABEL=$(date -d "@${DUE_EPOCH}" '+%Y-%m-%d %H:%M %Z')

# Setup SSH_ASKPASS only if a passphrase was provided
setup_ssh_askpass_optional

# Ensure REMOTE_DIR is relative to home (strip leading /)
REMOTE_DIR="${REMOTE_DIR#/}"

PENDING_DIR="${REMOTE_DIR}-pending"
TARBALL_NAME="${NOW_EPOCH}-${DEPLOY_MODE}-at-${DUE_EPOCH}.tar.gz"
LOCAL_TARBALL="/tmp/sono-stage-${TARBALL_NAME}"
SSH_CMD="ssh -o StrictHostKeyChecking=no ${SSH_USER}@${SSH_HOST}"

echo -e "${BLUE}============================================${NC}"
echo -e "${BLUE}SSH Stage: ${DEPLOY_MODE} mode (deferred swap)${NC}"
echo -e "${BLUE}============================================${NC}"
echo ""
echo "SSH Host: $SSH_HOST"
echo "Remote Dir: $REMOTE_DIR"
echo "Pending Dir: $PENDING_DIR"
echo "Deploy Mode: $DEPLOY_MODE"
echo "Swap At: $DUE_LABEL"
echo "Local Dir: $LOCAL_DEPLOY_DIR"
echo ""

# Step 1: Create local tarball
echo -e "${BLUE}Creating tarball...${NC}"
if [ "$DEPLOY_MODE" = "full" ]; then
    tar czf "$LOCAL_TARBALL" -C "$LOCAL_DEPLOY_DIR" .
else
    tar czf "$LOCAL_TARBALL" -C "$LOCAL_DEPLOY_DIR" build/
fi
TARBALL_SIZE=$(du -h "$LOCAL_TARBALL" | cut -f1)
echo -e "${GREEN}Tarball created: ${TARBALL_SIZE}${NC}"
echo ""

# Step 2: Ensure remote pending directory exists
echo -e "${BLUE}Creating pending directory on server...${NC}"
$SSH_CMD "mkdir -p '${PENDING_DIR}'"
echo -e "${GREEN}Done${NC}"
echo ""

# Step 3: Upload with a .part suffix so a partial transfer is never picked up
echo -e "${BLUE}Uploading tarball via SCP...${NC}"
scp -o StrictHostKeyChecking=no "$LOCAL_TARBALL" \
    "${SSH_USER}@${SSH_HOST}:${PENDING_DIR}/${TARBALL_NAME}.part"
echo -e "${GREEN}Upload complete${NC}"
echo ""

# Step 4: Rename to the final name, making the build visible to the cron script
echo -e "${BLUE}Publishing tarball to pending queue...${NC}"
$SSH_CMD "mv '${PENDING_DIR}/${TARBALL_NAME}.part' '${PENDING_DIR}/${TARBALL_NAME}'"
echo -e "${GREEN}Done${NC}"
echo ""

# Step 5: Report what is currently queued
echo -e "${BLUE}Pending builds on server:${NC}"
$SSH_CMD "ls -1 '${PENDING_DIR}'/*.tar.gz 2>/dev/null || echo '(none)'"
echo ""

# Step 6: Local cleanup
rm -f "$LOCAL_TARBALL"

# Cleanup SSH_ASKPASS
cleanup_ssh_askpass

echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}Build staged successfully (NOT live yet)${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""
echo "Mode: $DEPLOY_MODE"
echo "Tarball: ${PENDING_DIR}/${TARBALL_NAME}"
echo "Swap at: ${DUE_LABEL}"
echo ""
echo "The atomic swap will be performed by the remote cron job."
echo "To swap immediately, run: make swap-now ENV=production"
echo ""
