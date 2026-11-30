#!/bin/bash

# Project: shadows-of-new-orleans
# Runs an arbitrary command on the remote server via SSH.
#
# Thin wrapper around ssh that reuses the SSH_ASKPASS passphrase setup, so
# Makefile targets do not have to duplicate it.

set -e

# Source SSH helper functions
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "${SCRIPT_DIR}/ssh-helpers.sh"

# Arguments
SSH_HOST=$1
SSH_USER=$2
SSH_PASS=$3
REMOTE_COMMAND=$4

# Validate arguments
# SSH_PASS may be empty when the key needs no passphrase (or is in an agent)
if [ -z "$SSH_HOST" ] || [ -z "$SSH_USER" ] || [ -z "$REMOTE_COMMAND" ]; then
    echo -e "${RED}Error: Missing required arguments${NC}"
    echo "Usage: $0 <ssh_host> <ssh_user> <ssh_pass> <remote_command>"
    exit 1
fi

# Setup SSH_ASKPASS only if a passphrase was provided
setup_ssh_askpass_optional

EXIT_CODE=0
ssh -o StrictHostKeyChecking=no "${SSH_USER}@${SSH_HOST}" "$REMOTE_COMMAND" || EXIT_CODE=$?

# Cleanup SSH_ASKPASS
cleanup_ssh_askpass

exit $EXIT_CODE
