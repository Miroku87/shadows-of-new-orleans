#!/bin/bash

# Project: shadows-of-new-orleans
# Database SSH status check script

set -e  # Exit on error

# Source SSH helper functions
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "${SCRIPT_DIR}/ssh-helpers.sh"

# Arguments
SSH_HOST=$1
SSH_USER=$2
SSH_PASS=$3
DB_HOST=$4
DB_USER=$5
DB_PASS=$6
DB_NAME=$7

# Validate arguments
if [ -z "$SSH_HOST" ] || [ -z "$SSH_USER" ] || [ -z "$SSH_PASS" ] || \
   [ -z "$DB_HOST" ] || [ -z "$DB_USER" ] || [ -z "$DB_PASS" ] || \
   [ -z "$DB_NAME" ]; then
    echo "Error: Missing required arguments"
    echo "Usage: $0 <ssh_host> <ssh_user> <ssh_pass> <db_host> <db_user> <db_pass> <db_name>"
    exit 1
fi

echo "📊 Querying database..."
echo "   DB_HOST: $DB_HOST"
echo "   DB_USER: $DB_USER"
echo "   DB_NAME: $DB_NAME"
echo "   DB_PASSWORD: [hidden]"
echo ""

# Setup SSH_ASKPASS
setup_ssh_askpass

TABLE_COUNT=$(ssh -T -n -o StrictHostKeyChecking=no -o ConnectTimeout=10 \
    "${SSH_USER}@${SSH_HOST}" \
    "mysql -h $DB_HOST -u $DB_USER -p'$DB_PASS' $DB_NAME -sN -e 'SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=\"$DB_NAME\";'" 2>&1)

EXIT_CODE=$?

if [ $EXIT_CODE -ne 0 ] || [ -z "$TABLE_COUNT" ]; then
    echo "Error: Failed to connect to database or query failed"
    echo "Output: $TABLE_COUNT"
    cleanup_ssh_askpass
    exit 1
fi

# Check if output contains error
if echo "$TABLE_COUNT" | grep -qi "error"; then
    echo "MySQL Error:"
    echo "$TABLE_COUNT"
    cleanup_ssh_askpass
    exit 1
fi

echo "Tables found: $TABLE_COUNT"

if [ "$TABLE_COUNT" -gt 0 ] 2>/dev/null; then
    echo ""
    echo "Table list:"

    ssh -T -n -o StrictHostKeyChecking=no -o ConnectTimeout=10 \
        "${SSH_USER}@${SSH_HOST}" \
        "mysql -h $DB_HOST -u $DB_USER -p'$DB_PASS' $DB_NAME -sN -e 'SHOW TABLES;'" 2>&1
else
    echo "Database is empty (no tables)"
fi

# Cleanup SSH_ASKPASS
cleanup_ssh_askpass
