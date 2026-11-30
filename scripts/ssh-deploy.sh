#!/bin/bash

# Project: shadows-of-new-orleans
# SSH Deploy Script (SCP + Tar + Atomic Swap)
#
# Deploys files via SSH with near-zero downtime using atomic directory swap.
# Supports two modes:
#   - "full": replaces entire deployment (preserves node_modules)
#   - "build": replaces only build/ directory (faster, for code-only changes)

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

# Validate arguments
if [ -z "$SSH_HOST" ] || [ -z "$SSH_USER" ] || [ -z "$SSH_PASS" ] || \
   [ -z "$REMOTE_DIR" ] || [ -z "$DEPLOY_MODE" ]; then
    echo -e "${RED}Error: Missing required arguments${NC}"
    echo "Usage: $0 <ssh_host> <ssh_user> <ssh_pass> <remote_dir> <full|build> [local_deploy_dir]"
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

if [ "$DEPLOY_MODE" = "build" ] && [ ! -d "$LOCAL_DEPLOY_DIR/build" ]; then
    echo -e "${RED}Error: build/ directory not found in ${LOCAL_DEPLOY_DIR}${NC}"
    exit 1
fi

# Setup SSH_ASKPASS
setup_ssh_askpass

# Ensure REMOTE_DIR is relative to home (strip leading /)
REMOTE_DIR="${REMOTE_DIR#/}"

TIMESTAMP=$(date +%s)
LOCAL_TARBALL="/tmp/sono-deploy-${TIMESTAMP}.tar.gz"
SSH_CMD="ssh -o StrictHostKeyChecking=no ${SSH_USER}@${SSH_HOST}"

echo -e "${BLUE}============================================${NC}"
echo -e "${BLUE}SSH Deploy: ${DEPLOY_MODE} mode${NC}"
echo -e "${BLUE}============================================${NC}"
echo ""
echo "SSH Host: $SSH_HOST"
echo "Remote Dir: $REMOTE_DIR"
echo "Deploy Mode: $DEPLOY_MODE"
echo "Local Dir: $LOCAL_DEPLOY_DIR"
echo ""

# Step 1: Clean up stale directories from previous failed deploys
echo -e "${BLUE}Cleaning up stale deploy artifacts...${NC}"
$SSH_CMD "rm -rf ${REMOTE_DIR}-deploy-* ${REMOTE_DIR}-old-* ${REMOTE_DIR}-buildtmp-* ${REMOTE_DIR}-nm-*" 2>/dev/null || true
echo -e "${GREEN}Done${NC}"
echo ""

if [ "$DEPLOY_MODE" = "full" ]; then
    # =========================================================================
    # FULL DEPLOY
    # =========================================================================
    STAGING_DIR="${REMOTE_DIR}-deploy-${TIMESTAMP}"
    OLD_DIR="${REMOTE_DIR}-old-${TIMESTAMP}"

    # Step 2: Create local tarball
    echo -e "${BLUE}Creating tarball...${NC}"
    tar czf "$LOCAL_TARBALL" -C "$LOCAL_DEPLOY_DIR" .
    TARBALL_SIZE=$(du -h "$LOCAL_TARBALL" | cut -f1)
    echo -e "${GREEN}Tarball created: ${TARBALL_SIZE}${NC}"
    echo ""

    # Step 3: Create remote staging directory
    echo -e "${BLUE}Creating staging directory on server...${NC}"
    $SSH_CMD "mkdir -p '${STAGING_DIR}'"
    echo -e "${GREEN}Done${NC}"
    echo ""

    # Step 4: Upload tarball
    echo -e "${BLUE}Uploading tarball via SCP...${NC}"
    scp -o StrictHostKeyChecking=no "$LOCAL_TARBALL" "${SSH_USER}@${SSH_HOST}:${STAGING_DIR}/deploy.tar.gz"
    echo -e "${GREEN}Upload complete${NC}"
    echo ""

    # Step 5: Extract and delete remote tarball
    echo -e "${BLUE}Extracting on server...${NC}"
    $SSH_CMD "cd '${STAGING_DIR}' && tar xzf deploy.tar.gz && rm deploy.tar.gz"
    echo -e "${GREEN}Done${NC}"
    echo ""

    # Step 6: Park node_modules, swap, restore node_modules
    echo -e "${BLUE}Performing atomic swap (preserving node_modules)...${NC}"
    NODE_MODULES_TMP="${REMOTE_DIR}-nm-${TIMESTAMP}"
    $SSH_CMD "
        # Park node_modules outside the live dir
        if [ -d '${REMOTE_DIR}/node_modules' ]; then
            mv '${REMOTE_DIR}/node_modules' '${NODE_MODULES_TMP}'
        fi

        # Atomic swap
        if [ -d '${REMOTE_DIR}' ]; then
            mv '${REMOTE_DIR}' '${OLD_DIR}'
        fi && \
        mv '${STAGING_DIR}' '${REMOTE_DIR}' || {
            echo 'SWAP FAILED - rolling back!'
            if [ -d '${OLD_DIR}' ]; then
                mv '${OLD_DIR}' '${REMOTE_DIR}'
            fi
            # Restore node_modules to original location
            if [ -d '${NODE_MODULES_TMP}' ]; then
                mv '${NODE_MODULES_TMP}' '${REMOTE_DIR}/node_modules'
            fi
            exit 1
        }

        # Restore node_modules into the new live dir
        if [ -d '${NODE_MODULES_TMP}' ]; then
            mv '${NODE_MODULES_TMP}' '${REMOTE_DIR}/node_modules'
        fi
    "
    echo -e "${GREEN}Swap complete${NC}"
    echo ""

    # Step 7: Restart Passenger
    echo -e "${BLUE}Restarting Passenger...${NC}"
    $SSH_CMD "mkdir -p '${REMOTE_DIR}/tmp' && touch '${REMOTE_DIR}/tmp/restart.txt'"
    echo -e "${GREEN}Passenger restart triggered${NC}"
    echo ""

    # Step 8: Cleanup
    echo -e "${BLUE}Cleaning up...${NC}"
    $SSH_CMD "rm -rf '${OLD_DIR}' '${NODE_MODULES_TMP}'" 2>/dev/null || true
    rm -f "$LOCAL_TARBALL"
    echo -e "${GREEN}Done${NC}"

else
    # =========================================================================
    # BUILD-ONLY DEPLOY
    # =========================================================================
    TEMP_DIR="${REMOTE_DIR}-buildtmp-${TIMESTAMP}"

    # Step 2: Create local tarball of build/ only
    echo -e "${BLUE}Creating build tarball...${NC}"
    tar czf "$LOCAL_TARBALL" -C "$LOCAL_DEPLOY_DIR" build/
    TARBALL_SIZE=$(du -h "$LOCAL_TARBALL" | cut -f1)
    echo -e "${GREEN}Tarball created: ${TARBALL_SIZE}${NC}"
    echo ""

    # Step 3: Create remote temp directory
    echo -e "${BLUE}Creating temp directory on server...${NC}"
    $SSH_CMD "mkdir -p '${TEMP_DIR}'"
    echo -e "${GREEN}Done${NC}"
    echo ""

    # Step 4: Upload tarball
    echo -e "${BLUE}Uploading tarball via SCP...${NC}"
    scp -o StrictHostKeyChecking=no "$LOCAL_TARBALL" "${SSH_USER}@${SSH_HOST}:${TEMP_DIR}/deploy.tar.gz"
    echo -e "${GREEN}Upload complete${NC}"
    echo ""

    # Step 5: Extract and delete remote tarball
    echo -e "${BLUE}Extracting on server...${NC}"
    $SSH_CMD "cd '${TEMP_DIR}' && tar xzf deploy.tar.gz && rm deploy.tar.gz"
    echo -e "${GREEN}Done${NC}"
    echo ""

    # Step 6: Atomic swap of build/ with rollback
    echo -e "${BLUE}Performing atomic swap of build/...${NC}"
    $SSH_CMD "
        if [ -d '${REMOTE_DIR}/build' ]; then
            mv '${REMOTE_DIR}/build' '${REMOTE_DIR}/build-old-${TIMESTAMP}'
        fi && \
        mv '${TEMP_DIR}/build' '${REMOTE_DIR}/build' || {
            echo 'BUILD SWAP FAILED - rolling back!'
            if [ -d '${REMOTE_DIR}/build-old-${TIMESTAMP}' ]; then
                mv '${REMOTE_DIR}/build-old-${TIMESTAMP}' '${REMOTE_DIR}/build'
            fi
            exit 1
        }
    "
    echo -e "${GREEN}Swap complete${NC}"
    echo ""

    # Step 7: Restart Passenger
    echo -e "${BLUE}Restarting Passenger...${NC}"
    $SSH_CMD "mkdir -p '${REMOTE_DIR}/tmp' && touch '${REMOTE_DIR}/tmp/restart.txt'"
    echo -e "${GREEN}Passenger restart triggered${NC}"
    echo ""

    # Step 8: Cleanup
    echo -e "${BLUE}Cleaning up...${NC}"
    $SSH_CMD "rm -rf '${TEMP_DIR}' '${REMOTE_DIR}/build-old-${TIMESTAMP}'" 2>/dev/null || true
    rm -f "$LOCAL_TARBALL"
    echo -e "${GREEN}Done${NC}"
fi

# Cleanup SSH_ASKPASS
cleanup_ssh_askpass

echo ""
echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}SSH Deploy completed successfully!${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""
echo "Mode: $DEPLOY_MODE"
echo "Remote directory: $REMOTE_DIR"
echo ""
