#!/bin/bash

# Project: shadows-of-new-orleans
# Remote npm install script via SSH
#
# This script connects to the remote server and runs npm install in the deployment directory

set -e  # Exit on error

# Source SSH helper functions
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "${SCRIPT_DIR}/ssh-helpers.sh"

# Arguments
SSH_HOST=$1
SSH_USER=$2
SSH_PASS=$3
REMOTE_DIR=$4
ENV=$5

# Validate arguments
if [ -z "$SSH_HOST" ] || [ -z "$SSH_USER" ] || [ -z "$SSH_PASS" ] || \
   [ -z "$REMOTE_DIR" ] || [ -z "$ENV" ]; then
    echo -e "${RED}Error: Missing required arguments${NC}"
    echo "Usage: $0 <ssh_host> <ssh_user> <ssh_pass> <remote_dir> <env>"
    exit 1
fi

# Validate environment
if [ "$ENV" != "staging" ] && [ "$ENV" != "prod" ]; then
    echo -e "${RED}Error: ENV must be 'staging' or 'prod'${NC}"
    exit 1
fi

# Setup SSH_ASKPASS
setup_ssh_askpass

echo -e "${BLUE}============================================${NC}"
echo -e "${BLUE}NPM Install on Remote Server: ${ENV}${NC}"
echo -e "${BLUE}============================================${NC}"
echo ""
echo "SSH Host: $SSH_HOST"
echo "SSH User: $SSH_USER"
echo "Remote Dir: $REMOTE_DIR"
echo ""

# Step 1: Check if remote directory exists
echo -e "${BLUE}📁 Checking remote directory...${NC}"
if ! ssh -o StrictHostKeyChecking=no "${SSH_USER}@${SSH_HOST}" \
    "[ -d ${REMOTE_DIR} ]" 2>&1; then
    echo -e "${RED}❌ Remote directory does not exist: ${REMOTE_DIR}${NC}"
    cleanup_ssh_askpass
    exit 1
fi
echo -e "${GREEN}✅ Remote directory found${NC}"
echo ""

# Step 2: Check if package.json exists
echo -e "${BLUE}📋 Checking for package.json...${NC}"
if ! ssh -o StrictHostKeyChecking=no "${SSH_USER}@${SSH_HOST}" \
    "[ -f ${REMOTE_DIR}/package.json ]" 2>&1; then
    echo -e "${RED}❌ package.json not found in ${REMOTE_DIR}${NC}"
    cleanup_ssh_askpass
    exit 1
fi
echo -e "${GREEN}✅ package.json found${NC}"
echo ""

# Step 3: Run npm install
echo -e "${BLUE}📦 Installing dependencies on remote server...${NC}"
echo -e "${YELLOW}This may take a few minutes...${NC}"
echo ""

if ! ssh -o StrictHostKeyChecking=no "${SSH_USER}@${SSH_HOST}" \
    "cd ${REMOTE_DIR} && npm install --omit=dev" 2>&1; then
    echo ""
    echo -e "${RED}❌ Failed to install dependencies${NC}"
    cleanup_ssh_askpass
    exit 1
fi

echo ""
echo -e "${GREEN}✅ Dependencies installed successfully${NC}"
echo ""

# Step 4: Verify node_modules exists
echo -e "${BLUE}🔍 Verifying installation...${NC}"
MODULE_COUNT=$(ssh -o StrictHostKeyChecking=no "${SSH_USER}@${SSH_HOST}" \
    "[ -d ${REMOTE_DIR}/node_modules ] && ls -1 ${REMOTE_DIR}/node_modules 2>/dev/null | wc -l || echo 0" 2>&1)

if [ $? -eq 0 ] && [ "$MODULE_COUNT" -gt 0 ]; then
    echo -e "${GREEN}✅ Installation verified${NC}"
    echo -e "${GREEN}   Modules installed: ${MODULE_COUNT}${NC}"
else
    echo -e "${YELLOW}⚠️  Could not verify installation${NC}"
fi
echo ""

# Cleanup SSH_ASKPASS
cleanup_ssh_askpass

# Success message
echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}✨ NPM install completed successfully!${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""
echo "Environment: $ENV"
echo "Remote directory: $REMOTE_DIR"
echo "Modules: $MODULE_COUNT"
echo ""
