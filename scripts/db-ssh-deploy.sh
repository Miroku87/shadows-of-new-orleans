#!/bin/bash

# Project: shadows-of-new-orleans
# Database SSH deployment script
#
# This script uploads SQL files to remote server via SCP and executes them via SSH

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
ENV=$8

# Validate arguments
if [ -z "$SSH_HOST" ] || [ -z "$SSH_USER" ] || [ -z "$SSH_PASS" ] || \
   [ -z "$DB_HOST" ] || [ -z "$DB_USER" ] || [ -z "$DB_PASS" ] || \
   [ -z "$DB_NAME" ] || [ -z "$ENV" ]; then
    echo -e "${RED}Error: Missing required arguments${NC}"
    echo "Usage: $0 <ssh_host> <ssh_user> <ssh_pass> <db_host> <db_user> <db_pass> <db_name> <env>"
    exit 1
fi

# Validate environment
if [ "$ENV" != "staging" ] && [ "$ENV" != "prod" ]; then
    echo -e "${RED}Error: ENV must be 'staging' or 'prod'${NC}"
    exit 1
fi

# Setup SSH_ASKPASS after reading arguments (needs $SSH_PASS to be set)
setup_ssh_askpass

# File paths
SCHEMA_FILE="sql/schema.sql"
SEED_FILE="sql/seed-${ENV}.sql"
# Use home directory instead of /tmp (may have restrictions)
REMOTE_TMP_DIR="sono-db-deploy-$$"
REMOTE_SCHEMA="${REMOTE_TMP_DIR}/schema.sql"
REMOTE_SEED="${REMOTE_TMP_DIR}/seed.sql"

echo -e "${BLUE}============================================${NC}"
echo -e "${BLUE}Database Deployment: ${ENV}${NC}"
echo -e "${BLUE}============================================${NC}"
echo ""
echo "SSH Host: $SSH_HOST"
echo "SSH User: $SSH_USER"
echo "DB Host: $DB_HOST"
echo "DB Name: $DB_NAME"
echo ""

# Check if SQL files exist
if [ ! -f "$SCHEMA_FILE" ]; then
    echo -e "${RED}Error: Schema file not found: $SCHEMA_FILE${NC}"
    echo -e "${YELLOW}Run 'make sql-generate' first${NC}"
    exit 1
fi

if [ ! -f "$SEED_FILE" ]; then
    echo -e "${RED}Error: Seed file not found: $SEED_FILE${NC}"
    echo -e "${YELLOW}Run 'make sql-generate' first${NC}"
    exit 1
fi

# Confirmation for production
if [ "$ENV" = "prod" ]; then
    echo -e "${YELLOW}⚠️  WARNING: You are about to deploy to PRODUCTION!${NC}"
    echo -e "${YELLOW}This will modify the production database: ${DB_NAME}${NC}"
    echo ""
    read -p "Type 'YES' to continue: " confirmation

    if [ "$confirmation" != "YES" ]; then
        echo -e "${RED}Deployment cancelled${NC}"
        exit 1
    fi
    echo ""
fi

# Step 1: Create remote temporary directory
echo -e "${BLUE}📁 Creating remote temporary directory...${NC}"
ssh -o StrictHostKeyChecking=no "${SSH_USER}@${SSH_HOST}" \
    "mkdir -p ${REMOTE_TMP_DIR}" 2>&1

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Failed to create remote directory${NC}"
    cleanup_ssh_askpass
    exit 1
fi
echo -e "${GREEN}✅ Remote directory created${NC}"
echo ""

# Step 2: Upload schema file
echo -e "${BLUE}📤 Uploading schema.sql...${NC}"
scp -o StrictHostKeyChecking=no "$SCHEMA_FILE" \
    "${SSH_USER}@${SSH_HOST}:${REMOTE_SCHEMA}" 2>&1

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Failed to upload schema file${NC}"
    exit 1
fi
echo -e "${GREEN}✅ Schema uploaded${NC}"
echo ""

# Step 3: Upload seed file
echo -e "${BLUE}📤 Uploading seed-${ENV}.sql...${NC}"
scp -o StrictHostKeyChecking=no "$SEED_FILE" \
    "${SSH_USER}@${SSH_HOST}:${REMOTE_SEED}" 2>&1

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Failed to upload seed file${NC}"
    exit 1
fi
echo -e "${GREEN}✅ Seed file uploaded${NC}"
echo ""

# Step 4: Execute schema SQL
echo -e "${BLUE}🗄️  Executing schema.sql on remote database...${NC}"
ssh -o StrictHostKeyChecking=no "${SSH_USER}@${SSH_HOST}" \
    "mysql -h ${DB_HOST} -u ${DB_USER} -p'${DB_PASS}' ${DB_NAME} < ${REMOTE_SCHEMA}" 2>&1

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Failed to execute schema SQL${NC}"
    echo -e "${YELLOW}Cleaning up remote files...${NC}"
    ssh -o StrictHostKeyChecking=no "${SSH_USER}@${SSH_HOST}" \
        "rm -rf ${REMOTE_TMP_DIR}" 2>&1
    exit 1
fi
echo -e "${GREEN}✅ Schema executed successfully${NC}"
echo ""

# Step 5: Execute seed SQL
echo -e "${BLUE}🌱 Executing seed-${ENV}.sql on remote database...${NC}"
ssh -o StrictHostKeyChecking=no "${SSH_USER}@${SSH_HOST}" \
    "mysql -h ${DB_HOST} -u ${DB_USER} -p'${DB_PASS}' ${DB_NAME} < ${REMOTE_SEED}" 2>&1

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Failed to execute seed SQL${NC}"
    echo -e "${YELLOW}Schema was applied but seed data failed${NC}"
    echo -e "${YELLOW}Cleaning up remote files...${NC}"
    ssh -o StrictHostKeyChecking=no "${SSH_USER}@${SSH_HOST}" \
        "rm -rf ${REMOTE_TMP_DIR}" 2>&1
    exit 1
fi
echo -e "${GREEN}✅ Seed data executed successfully${NC}"
echo ""

# Step 6: Verify deployment
echo -e "${BLUE}🔍 Verifying deployment...${NC}"
TABLE_COUNT=$(ssh -o StrictHostKeyChecking=no "${SSH_USER}@${SSH_HOST}" \
    "mysql -h ${DB_HOST} -u ${DB_USER} -p'${DB_PASS}' ${DB_NAME} -sN -e 'SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = \"${DB_NAME}\"'" 2>&1)

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Database verification successful${NC}"
    echo -e "${GREEN}   Tables found: ${TABLE_COUNT}${NC}"
else
    echo -e "${YELLOW}⚠️  Could not verify deployment${NC}"
fi
echo ""

# Step 7: Cleanup remote files
echo -e "${BLUE}🧹 Cleaning up remote files...${NC}"
ssh -o StrictHostKeyChecking=no "${SSH_USER}@${SSH_HOST}" \
    "rm -rf ${REMOTE_TMP_DIR}" 2>&1

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Cleanup completed${NC}"
else
    echo -e "${YELLOW}⚠️  Could not cleanup remote files${NC}"
fi
echo ""

# Cleanup SSH_ASKPASS
cleanup_ssh_askpass

# Success message
echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}✨ Database deployment completed successfully!${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""
echo "Environment: $ENV"
echo "Database: $DB_NAME"
echo "Tables: $TABLE_COUNT"
echo ""
