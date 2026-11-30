#!/bin/bash

# Project: shadows-of-new-orleans
# Installs the deferred swap script and its crontab entry on the remote server.
#
# Uploads scripts/remote/deferred-swap.sh into ~/sono-scripts/ and installs a
# crontab entry running it every few minutes; each staged build carries its own
# swap time. Idempotent: an entry for the same live dir is replaced.

set -e

# Source SSH helper functions
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "${SCRIPT_DIR}/ssh-helpers.sh"

# Arguments
SSH_HOST=$1
SSH_USER=$2
SSH_PASS=$3
REMOTE_DIR=$4
CRON_INTERVAL_MINUTES=$5
NOTIFY_EMAIL=$6

# Validate arguments
# SSH_PASS may be empty when the key needs no passphrase (or is in an agent)
if [ -z "$SSH_HOST" ] || [ -z "$SSH_USER" ] || [ -z "$REMOTE_DIR" ] || \
   [ -z "$CRON_INTERVAL_MINUTES" ] || [ -z "$NOTIFY_EMAIL" ]; then
    echo -e "${RED}Error: Missing required arguments${NC}"
    echo "Usage: $0 <ssh_host> <ssh_user> <ssh_pass> <remote_dir> <interval_minutes> <notify_email>"
    exit 1
fi

if ! [[ "$CRON_INTERVAL_MINUTES" =~ ^[0-9]+$ ]] || \
   [ "$CRON_INTERVAL_MINUTES" -lt 1 ] || [ "$CRON_INTERVAL_MINUTES" -gt 59 ]; then
    echo -e "${RED}Error: interval must be a number of minutes between 1 and 59${NC}"
    exit 1
fi

# Setup SSH_ASKPASS only if a passphrase was provided
setup_ssh_askpass_optional

# Ensure REMOTE_DIR is relative to home (strip leading /)
REMOTE_DIR="${REMOTE_DIR#/}"

REMOTE_SCRIPTS_DIR="sono-scripts"
REMOTE_SCRIPT_PATH="${REMOTE_SCRIPTS_DIR}/deferred-swap.sh"
LOCAL_SCRIPT="${SCRIPT_DIR}/remote/deferred-swap.sh"
CRON_MARKER="# shadows-of-new-orleans deferred swap (${REMOTE_DIR})"
SSH_CMD="ssh -o StrictHostKeyChecking=no ${SSH_USER}@${SSH_HOST}"

if [ ! -f "$LOCAL_SCRIPT" ]; then
    echo -e "${RED}Error: local script not found: ${LOCAL_SCRIPT}${NC}"
    cleanup_ssh_askpass
    exit 1
fi

echo -e "${BLUE}============================================${NC}"
echo -e "${BLUE}Install deferred swap cron on remote server${NC}"
echo -e "${BLUE}============================================${NC}"
echo ""
echo "SSH Host: $SSH_HOST"
echo "Live Dir: \$HOME/${REMOTE_DIR}"
echo "Schedule: */${CRON_INTERVAL_MINUTES} * * * * (every ${CRON_INTERVAL_MINUTES} minutes)"
echo "MAILTO: $NOTIFY_EMAIL"
echo ""

# Step 1: Upload the swap script
echo -e "${BLUE}Uploading deferred-swap.sh...${NC}"
$SSH_CMD "mkdir -p '${REMOTE_SCRIPTS_DIR}'"
scp -o StrictHostKeyChecking=no "$LOCAL_SCRIPT" \
    "${SSH_USER}@${SSH_HOST}:${REMOTE_SCRIPT_PATH}"
$SSH_CMD "chmod +x '${REMOTE_SCRIPT_PATH}'"
echo -e "${GREEN}Done${NC}"
echo ""

# Step 2: Ensure the pending directory exists
echo -e "${BLUE}Ensuring pending directory exists...${NC}"
$SSH_CMD "mkdir -p '${REMOTE_DIR}-pending'"
echo -e "${GREEN}Done${NC}"
echo ""

# Step 3: Install/replace the crontab entry (idempotent via marker comment)
#
# cron does NOT expand variables in the command, so $HOME is resolved here, on
# the server, and the crontab ends up holding absolute paths. cPanel reads the
# very same user crontab, so the entry shows up in its Cron Jobs list too.
echo -e "${BLUE}Installing crontab entry...${NC}"
$SSH_CMD "
    set -e
    CRON_TMP=\$(mktemp)
    CRON_BODY=\$(mktemp)

    # Drop the previous entry: the marker comment AND the command line after it
    crontab -l 2>/dev/null \
        | grep -v -F '${CRON_MARKER}' \
        | grep -v -F '${REMOTE_SCRIPT_PATH}' \
        | grep -v '^MAILTO=' > \"\$CRON_BODY\" || true

    {
        echo 'MAILTO=${NOTIFY_EMAIL}'
        cat \"\$CRON_BODY\"
        echo '${CRON_MARKER}'
        echo \"*/${CRON_INTERVAL_MINUTES} * * * * \$HOME/${REMOTE_SCRIPT_PATH} \$HOME/${REMOTE_DIR} >/dev/null\"
    } > \"\$CRON_TMP\"

    crontab \"\$CRON_TMP\"
    rm -f \"\$CRON_TMP\" \"\$CRON_BODY\"
"
echo -e "${GREEN}Done${NC}"
echo ""

# Step 4: Show the resulting crontab
echo -e "${BLUE}Remote crontab:${NC}"
$SSH_CMD "crontab -l"
echo ""

# Cleanup SSH_ASKPASS
cleanup_ssh_askpass

echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}Deferred swap cron installed successfully!${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""
echo "Script: \$HOME/${REMOTE_SCRIPT_PATH}"
echo "Log: \$HOME/sono-deferred-swap.log"
echo ""
