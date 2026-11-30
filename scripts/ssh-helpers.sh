#!/bin/bash

# Project: shadows-of-new-orleans
# SSH Helper Functions
#
# Common functions for SSH operations with passphrase authentication

# Color codes for output
export RED='\033[0;31m'
export GREEN='\033[0;32m'
export YELLOW='\033[1;33m'
export BLUE='\033[0;34m'
export NC='\033[0m' # No Color

# Setup SSH_ASKPASS only when a passphrase is set (keys in an agent need none)
setup_ssh_askpass_optional() {
    [ -z "${SSH_PASS:-}" ] && return 0
    setup_ssh_askpass
}

# Setup SSH with passphrase using SSH_ASKPASS
setup_ssh_askpass() {
    export DISPLAY=:0
    export SSH_ASKPASS_REQUIRE=force
    export SSH_ASKPASS=$(mktemp)
    echo "#!/bin/sh" > "$SSH_ASKPASS"
    echo "echo '$SSH_PASS'" >> "$SSH_ASKPASS"
    chmod +x "$SSH_ASKPASS"
}

# Cleanup SSH_ASKPASS temporary file
cleanup_ssh_askpass() {
    [ -n "${SSH_ASKPASS:-}" ] && rm -f "$SSH_ASKPASS"
    return 0
}
