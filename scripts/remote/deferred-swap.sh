#!/bin/bash

# Project: shadows-of-new-orleans
# Deferred Atomic Swap Script (RUNS ON THE REMOTE SERVER, via cron)
#
# Checks the pending directory for staged build tarballs uploaded by
# `make ssh-stage`. If the directory is empty the script exits silently so cron
# produces no output (and therefore no MAILTO mail).
#
# If one or more tarballs are present, the most recent one is swapped in once its
# due time has passed, and the older ones are discarded. Name format:
#   <stage_epoch>-<mode>-at-<due_epoch>.tar.gz
#   mode "full"  -> replace the whole live dir, preserving node_modules
#   mode "build" -> replace only the live build/ directory
# Set SWAP_FORCE=1 to ignore the due time (used by `make swap-now`).
#
# Errors are written to stderr so cron mails them via MAILTO. Every run that
# actually swaps something is appended to the log file.
#
# Usage: deferred-swap.sh <live_dir> [log_file]
#   live_dir: absolute path, or a name relative to $HOME
#             e.g. "/home/xubmeoyl/sono-files-production" or "sono-files-production"

set -uo pipefail

# cron runs with a minimal environment: make sure HOME is always usable
HOME="${HOME:-$(cd ~ && pwd)}"

LIVE_DIR_ARG="${1:-}"
LOG_FILE="${2:-${HOME}/sono-deferred-swap.log}"

readonly MODE_FULL="full"
readonly MODE_BUILD="build"
readonly LOG_MAX_BYTES=1048576
readonly RETRY_DELAY_SECONDS=86400
readonly FORCE_ENABLED="1"
readonly TARBALL_NAME_REGEX="^([0-9]+)-(${MODE_FULL}|${MODE_BUILD})-at-([0-9]+)\\.tar\\.gz$"

SWAP_FORCE="${SWAP_FORCE:-}"
TARBALL=""

if [ -z "$LIVE_DIR_ARG" ]; then
    echo "Error: missing live directory argument" >&2
    echo "Usage: $0 <live_dir> [log_file]" >&2
    exit 1
fi

# Accept an absolute path as-is; treat anything else as relative to $HOME
case "$LIVE_DIR_ARG" in
    /*) LIVE_DIR="$LIVE_DIR_ARG" ;;
    *) LIVE_DIR="${HOME}/${LIVE_DIR_ARG}" ;;
esac

PENDING_DIR="${LIVE_DIR}-pending"
TIMESTAMP=$(date +%s)
WORK_DIR="${LIVE_DIR}-swaptmp-${TIMESTAMP}"
OLD_DIR="${LIVE_DIR}-old-${TIMESTAMP}"
NODE_MODULES_TMP="${LIVE_DIR}-nm-${TIMESTAMP}"

# Rotate the log file once it grows past the size cap
rotateLog() {
    [ -f "$LOG_FILE" ] || return 0
    local size
    size=$(wc -c < "$LOG_FILE" 2>/dev/null || echo 0)
    [ "$size" -le "$LOG_MAX_BYTES" ] && return 0
    mv -f "$LOG_FILE" "${LOG_FILE}.1" 2>/dev/null || true
}

# Append a timestamped line to the log file
logLine() {
    printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$1" >> "$LOG_FILE" 2>/dev/null || true
}

# Push the pending tarball's due time one day ahead, so a failure mails once per day
postponeTarball() {
    [ -n "$TARBALL" ] && [ -f "$TARBALL" ] || return 0
    local next_due=$(( $(date +%s) + RETRY_DELAY_SECONDS ))
    local postponed="${PENDING_DIR}/${STAGE_EPOCH}-${DEPLOY_MODE}-at-${next_due}.tar.gz"
    mv -f "$TARBALL" "$postponed" 2>/dev/null || return 0
    logLine "Retry postponed to $(date -d "@${next_due}" '+%Y-%m-%d %H:%M:%S')"
}

# Log a failure and report it on stderr so cron sends the notification mail
fail() {
    logLine "ERROR: $1"
    postponeTarball
    echo "[shadows-of-new-orleans] deferred swap FAILED: $1" >&2
    echo "See log: ${LOG_FILE}" >&2
    exit 1
}

# Remove leftover directories from previous interrupted runs
cleanupStaleDirs() {
    rm -rf "${LIVE_DIR}"-swaptmp-* "${LIVE_DIR}"-old-* "${LIVE_DIR}"-nm-* 2>/dev/null || true
}

rotateLog

# Nothing staged: exit silently so cron stays quiet
[ -d "$PENDING_DIR" ] || exit 0

# Collect pending tarballs, oldest first: names start with an epoch so a sorted
# glob is enough. No process substitution here: cron may run with a bare
# environment where /dev/fd is unavailable.
pending_files=()
for file in "$PENDING_DIR"/*.tar.gz; do
    [ -f "$file" ] && pending_files+=("$file")
done

pending_count=${#pending_files[@]}
[ "$pending_count" -eq 0 ] && exit 0

# The most recent tarball wins; all the others are discarded once it is due
LATEST="${pending_files[$((pending_count - 1))]}"
TARBALL_NAME="${LATEST##*/}"

# Unknown names are moved out of the queue, or every run would mail the same error
if [[ ! "$TARBALL_NAME" =~ $TARBALL_NAME_REGEX ]]; then
    mv -f "$LATEST" "${LATEST}.rejected" 2>/dev/null || true
    fail "unrecognized tarball name '${TARBALL_NAME}', renamed to ${TARBALL_NAME}.rejected"
fi
STAGE_EPOCH="${BASH_REMATCH[1]}"
DEPLOY_MODE="${BASH_REMATCH[2]}"
DUE_EPOCH="${BASH_REMATCH[3]}"

# Not due yet: exit silently, this cron runs every few minutes
if [ "$SWAP_FORCE" != "$FORCE_ENABLED" ] && [ "$(date +%s)" -lt "$DUE_EPOCH" ]; then
    exit 0
fi
TARBALL="$LATEST"

logLine "Found ${pending_count} pending build(s), selected ${TARBALL_NAME}"

index=0
while [ "$index" -lt "$((pending_count - 1))" ]; do
    discarded="${pending_files[$index]##*/}"
    rm -f "${pending_files[$index]}" 2>/dev/null || true
    logLine "Discarded older pending build: ${discarded}"
    index=$((index + 1))
done

[ -d "$LIVE_DIR" ] || fail "live directory not found: ${LIVE_DIR}"

cleanupStaleDirs

# Extract the tarball into a temporary work directory
mkdir -p "$WORK_DIR" || fail "cannot create work directory ${WORK_DIR}"
if ! tar xzf "$TARBALL" -C "$WORK_DIR" 2>/dev/null; then
    rm -rf "$WORK_DIR"
    fail "cannot extract ${TARBALL_NAME} (corrupted upload?)"
fi

# Sanity check: a usable payload always contains build/
if [ ! -d "${WORK_DIR}/build" ]; then
    rm -rf "$WORK_DIR"
    fail "extracted payload has no build/ directory (${TARBALL_NAME})"
fi

if [ "$DEPLOY_MODE" = "$MODE_FULL" ]; then
    # Park node_modules outside the live dir so the swap preserves it
    if [ -d "${LIVE_DIR}/node_modules" ]; then
        mv "${LIVE_DIR}/node_modules" "$NODE_MODULES_TMP" || {
            rm -rf "$WORK_DIR"
            fail "cannot park node_modules"
        }
    fi

    if ! mv "$LIVE_DIR" "$OLD_DIR"; then
        [ -d "$NODE_MODULES_TMP" ] && mv "$NODE_MODULES_TMP" "${LIVE_DIR}/node_modules"
        rm -rf "$WORK_DIR"
        fail "cannot move live dir aside"
    fi

    if ! mv "$WORK_DIR" "$LIVE_DIR"; then
        mv "$OLD_DIR" "$LIVE_DIR" 2>/dev/null || true
        [ -d "$NODE_MODULES_TMP" ] && mv "$NODE_MODULES_TMP" "${LIVE_DIR}/node_modules"
        rm -rf "$WORK_DIR"
        fail "swap failed, rolled back to previous version"
    fi

    # Restore node_modules into the new live dir
    if [ -d "$NODE_MODULES_TMP" ]; then
        mv "$NODE_MODULES_TMP" "${LIVE_DIR}/node_modules" || \
            fail "swap done but node_modules could not be restored, app may be broken"
    fi
else
    BUILD_OLD="${LIVE_DIR}/build-old-${TIMESTAMP}"

    if [ -d "${LIVE_DIR}/build" ]; then
        mv "${LIVE_DIR}/build" "$BUILD_OLD" || {
            rm -rf "$WORK_DIR"
            fail "cannot move current build/ aside"
        }
    fi

    if ! mv "${WORK_DIR}/build" "${LIVE_DIR}/build"; then
        [ -d "$BUILD_OLD" ] && mv "$BUILD_OLD" "${LIVE_DIR}/build"
        rm -rf "$WORK_DIR"
        fail "build swap failed, rolled back to previous build"
    fi

    rm -rf "$BUILD_OLD" "$WORK_DIR" 2>/dev/null || true
fi

# Restart Passenger so the new code is picked up
mkdir -p "${LIVE_DIR}/tmp" 2>/dev/null || true
touch "${LIVE_DIR}/tmp/restart.txt" || fail "swap done but Passenger restart could not be triggered"

# Read the deployed version for the log line, when available
DEPLOYED_VERSION="unknown"
if [ -f "${LIVE_DIR}/package.json" ]; then
    DEPLOYED_VERSION=$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' \
        "${LIVE_DIR}/package.json" | head -1)
    [ -z "$DEPLOYED_VERSION" ] && DEPLOYED_VERSION="unknown"
fi

# Point of no return passed: drop the tarball and the old live dir
rm -f "$TARBALL" 2>/dev/null || true
rm -rf "$OLD_DIR" 2>/dev/null || true

logLine "SUCCESS: swapped ${TARBALL_NAME} (mode=${DEPLOY_MODE}, version=${DEPLOYED_VERSION}), Passenger restarted"
exit 0
