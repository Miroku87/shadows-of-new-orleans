SHELL := /bin/bash

PRJ_NAME := shadows-of-new-orleans
SONO_FTP_HOST := shadowsofneworleans.it
SONO_FTP_USER := xubmeoyl
SONO_FTP_REMOTE_DIR_STAGING := /sono-files-staging
SONO_FTP_REMOTE_DIR_PRODUCTION := /sono-files-production
SONO_FTP_REMOTE_DIR = $(SONO_FTP_REMOTE_DIR_$(shell echo $(ENV) | tr a-z A-Z))

# SSH configuration (same as FTP for Keliweb)
SONO_SSH_HOST := $(SONO_FTP_HOST)
SONO_SSH_USER := $(SONO_FTP_USER)
LOCAL_DIS_DIR := $(shell pwd)/dist

# Load environment variables based on ENV (defaults to development)
ENV ?= development
ENV_FILE := .env.$(ENV)
ENV_LOCAL_FILE := .env.$(ENV).local

include $(ENV_FILE)
-include $(ENV_LOCAL_FILE)
export

# Deferred swap defaults (override on the command line or in .env.production.local)
MODE ?= build
SWAP_AT ?=
SWAP_DEFAULT_TIME ?= 05:30
SWAP_CRON_INTERVAL ?= 5
SWAP_NOTIFY_EMAIL ?= contact@example.com

# Docker commands
.PHONY: db-up db-down db-logs db-connect db-setup db-reset db-migrate db-seed db-studio db-clean-test-data db-reset-autoincrement db-clean-all test

test:
	npx vitest run

# Start MySQL container
db-up:
	@echo "🚀 Starting MySQL container..."
	docker compose -f docker/docker-compose.yml --env-file $(ENV_FILE) up -d mysql 
	@echo "⏳ Waiting for MySQL to be ready..."
	@until docker compose -f docker/docker-compose.yml --env-file $(ENV_FILE) exec -T mysql mysqladmin ping -h localhost -u root --silent; do sleep 2; done
	@echo "✅ MySQL is ready!"

# Stop MySQL container
db-down:
	@echo "🛑 Stopping MySQL container..."
	docker compose -f docker/docker-compose.yml --env-file $(ENV_FILE) down

# Show MySQL logs
db-logs:
	@echo "📋 MySQL container logs:"
	docker compose -f docker/docker-compose.yml --env-file $(ENV_FILE) logs -f mysql

# Connect to MySQL CLI
db-connect:
	@echo "🔗 Connecting to MySQL..."
	docker compose -f docker/docker-compose.yml --env-file $(ENV_FILE) exec mysql mysql -u root $${DB_NAME}

# Complete database setup (start container + migrate + seed)
db-setup: db-up
	@echo "🔧 Setting up database..."
	npm run db:setup

# Reset database completely (stop + start + setup)
db-reset:
	@echo "🗑️ Resetting database completely..."
	docker compose -f docker/docker-compose.yml --env-file $(ENV_FILE) down -v
	$(MAKE) db-setup

# Run database migrations (ensure container is running)
db-migrate:
	@echo "🏃 Running database migrations..."
	@$(MAKE) _ensure-db-running
	npm run db:migrate

# Seed database (ensure container is running)
db-seed:
	@echo "🌱 Seeding database..."
	@$(MAKE) _ensure-db-running
	npm run db:seed

# Open Drizzle Studio (ensure container is running)
db-studio:
	@echo "🎨 Opening Drizzle Studio..."
	@$(MAKE) _ensure-db-running
	npm run db:studio

# Generate new migrations
db-generate:
	@echo "📝 Generating database migrations..."
	npm run db:generate

# Clean test data from database
db-clean-test-data:
	@echo "🧹 Cleaning test data from database..."
	@$(MAKE) _ensure-db-running
	npm run db:clean-test-data

# Reset autoincrement counters
db-reset-autoincrement:
	@echo "🔄 Resetting autoincrement counters..."
	@$(MAKE) _ensure-db-running
	npm run db:reset-autoincrement

# Clean test data AND reset autoincrement (combo)
db-clean-all:
	@echo "🚀 Cleaning test data and resetting autoincrement..."
	@$(MAKE) _ensure-db-running
	npm run db:clean-all

# Internal helper to ensure MySQL container is running
_ensure-db-running:
	@if ! docker compose -f docker/docker-compose.yml --env-file $(ENV_FILE) ps mysql | grep -q "Up"; then \
		echo "🚀 MySQL container not running, starting..."; \
		$(MAKE) db-up; \
	fi

.PHONY: build
build:
	source ~/.nvm/nvm.sh && npm run build -- --mode $(ENV)
	@echo "📦 Creating Node.js deployment package..."
	@rm -rf deploy/
	@mkdir deploy
	@echo "📋 Copying server files..."
	@cp scripts/server.cjs deploy/
	@cp package.json deploy/
	@cp package-lock.json deploy/
	@echo "📁 Copying build directory..."
	@cp -r build/ deploy/build/
	@echo "✅ Node.js deployment package ready in ./deploy/"
	@echo "📤 Upload the contents of ./deploy/ to your hosting"
	@echo "📖 Read ./deploy/UPLOAD_INSTRUCTIONS.txt for setup steps"

# Internal helper to validate ENV variable for deployment
_check-env:
ifeq ($(ENV),development)
	$(error ENV must be 'staging' or 'production' for deployment)
endif
ifeq ($(SONO_FTP_REMOTE_DIR),)
	$(error Invalid ENV value "$(ENV)". Use ENV=staging or ENV=production)
endif
	@echo "Environment: $(ENV) -> $(SONO_FTP_REMOTE_DIR)"

delete-remote-files: _check-env
	./scripts/ftp-delete.sh \
		${SONO_FTP_HOST} \
		${SONO_FTP_USER} \
		'${SONO_FTP_PASSWORD}' \
		'${SONO_FTP_REMOTE_DIR}'

.PHONY: deploy
deploy: delete-remote-files
	./scripts/ftp-upload.sh \
		${SONO_FTP_HOST} \
		${SONO_FTP_USER} \
		'${SONO_FTP_PASSWORD}' \
		./deploy/ '${SONO_FTP_REMOTE_DIR}/'

build-deploy: build deploy

.PHONY: soft-deploy
soft-deploy: _check-env
	@echo "🗑️ Deleting remote build directory..."
	./scripts/ftp-delete.sh \
		${SONO_FTP_HOST} \
		${SONO_FTP_USER} \
		'${SONO_FTP_PASSWORD}' \
		'${SONO_FTP_REMOTE_DIR}/build'
	@echo "📤 Uploading new build..."
	./scripts/ftp-upload.sh \
		${SONO_FTP_HOST} \
		${SONO_FTP_USER} \
		'${SONO_FTP_PASSWORD}' \
		./deploy/build/ '${SONO_FTP_REMOTE_DIR}/build/'

.PHONY: build-soft-deploy
build-soft-deploy: build soft-deploy

# ==============================================================================
# SSH-Based Deployment (SCP + Tar + Atomic Swap)
# ==============================================================================

# Upload all files via SSH (requires ./deploy to exist, preserves node_modules)
.PHONY: ssh-upload-all
ssh-upload-all: _check-env
	./scripts/ssh-deploy.sh \
		$(SONO_SSH_HOST) \
		$(SONO_SSH_USER) \
		"$${SONO_SSH_PASSPHRASE}" \
		"$(SONO_FTP_REMOTE_DIR)" \
		"full" \
		./deploy

# Upload only build/ via SSH (requires ./deploy to exist)
.PHONY: ssh-upload-build
ssh-upload-build: _check-env
	./scripts/ssh-deploy.sh \
		$(SONO_SSH_HOST) \
		$(SONO_SSH_USER) \
		"$${SONO_SSH_PASSPHRASE}" \
		"$(SONO_FTP_REMOTE_DIR)" \
		"build" \
		./deploy

# Build + upload build/ via SSH
.PHONY: ssh-deploy
ssh-deploy: build ssh-upload-build

# Complete SSH deployment (build + upload all + npm install)
.PHONY: ssh-full-deploy
ssh-full-deploy: build ssh-upload-all post-deploy

# ==============================================================================
# Deferred Deployment (stage now, atomic swap by remote cron)
# ==============================================================================

# Deferred deploy is production-only: on staging a release should go live at once
_check-deferred-env:
ifneq ($(ENV),production)
	$(error Deferred deploy is production-only. Use ENV=production (staging deploys go live immediately))
endif
ifneq ($(MODE),$(filter $(MODE),build full))
	$(error MODE must be 'build' or 'full'. Usage: make ssh-stage ENV=production MODE=build)
endif
	@echo "Environment: $(ENV) -> $(SONO_FTP_REMOTE_DIR) (mode: $(MODE))"

# Upload a build into the remote pending dir without swapping it live
.PHONY: ssh-stage
ssh-stage: _check-deferred-env
	./scripts/ssh-stage.sh \
		$(SONO_SSH_HOST) \
		$(SONO_SSH_USER) \
		"$${SONO_SSH_PASSPHRASE}" \
		"$(SONO_FTP_REMOTE_DIR)" \
		"$(MODE)" \
		./deploy \
		"$(SWAP_AT)" \
		"$(SWAP_DEFAULT_TIME)"

# Build + stage without going live
.PHONY: build-stage
build-stage: build ssh-stage

# Install the remote swap script and its crontab entry (runs every SWAP_CRON_INTERVAL minutes)
.PHONY: install-swap-cron
install-swap-cron: _check-env
ifneq ($(ENV),production)
	$(error Deferred swap cron is production-only. Use ENV=production)
endif
	./scripts/ssh-install-swap-cron.sh \
		$(SONO_SSH_HOST) \
		$(SONO_SSH_USER) \
		"$${SONO_SSH_PASSPHRASE}" \
		"$(SONO_FTP_REMOTE_DIR)" \
		"$(SWAP_CRON_INTERVAL)" \
		"$(SWAP_NOTIFY_EMAIL)"

# Trigger the swap immediately instead of waiting for the cron
.PHONY: swap-now
swap-now: _check-env
ifneq ($(ENV),production)
	$(error Deferred swap is production-only. Use ENV=production)
endif
	@echo "Running deferred swap on remote server..."
	@./scripts/ssh-run-remote.sh \
		$(SONO_SSH_HOST) \
		$(SONO_SSH_USER) \
		"$${SONO_SSH_PASSPHRASE}" \
		"SWAP_FORCE=1 \$$HOME/sono-scripts/deferred-swap.sh $(patsubst /%,%,$(SONO_FTP_REMOTE_DIR))"

# Show pending builds and the tail of the swap log
.PHONY: swap-status
swap-status: _check-env
ifneq ($(ENV),production)
	$(error Deferred swap is production-only. Use ENV=production)
endif
	@./scripts/ssh-run-remote.sh \
		$(SONO_SSH_HOST) \
		$(SONO_SSH_USER) \
		"$${SONO_SSH_PASSPHRASE}" \
		"echo '--- Pending builds (the last one wins) ---'; found=0; for f in '$(patsubst /%,%,$(SONO_FTP_REMOTE_DIR))-pending'/*.tar.gz; do [ -f \"\$$f\" ] || continue; found=1; due=\$${f##*-at-}; echo \"\$${f##*/}  ->  swap at \$$(date -d @\$${due%.tar.gz} '+%Y-%m-%d %H:%M %Z')\"; done; [ \$$found = 1 ] || echo '(none)'; echo; echo '--- Last 20 log lines ---'; tail -n 20 \$$HOME/sono-deferred-swap.log 2>/dev/null || echo '(no log yet)'"

# ==============================================================================
# Post-Deploy: Install dependencies on remote server
# ==============================================================================

.PHONY: post-deploy
post-deploy: _check-env
	@echo "📦 Installing dependencies on remote server..."
	./scripts/npm-install-remote.sh \
		$(SONO_SSH_HOST) \
		$(SONO_SSH_USER) \
		"$${SONO_SSH_PASSPHRASE}" \
		"$(SONO_FTP_REMOTE_DIR)" \
		$(ENV)

# Complete deployment workflow (build + upload + npm install)
.PHONY: full-deploy
full-deploy: build-deploy post-deploy

# ==============================================================================
# Database Deployment (Remote via SSH)
# ==============================================================================

# Helper to check database environment and load credentials
_check-db-env: _check-env
	@if [ ! -f .env.$(ENV) ]; then \
		echo "❌ Missing .env.$(ENV) file"; \
		echo "Create it with database credentials for $(ENV) environment"; \
		exit 1; \
	fi
	@echo "✅ Environment validated: $(ENV)"

# Generate SQL files from Drizzle migrations and seed data
.PHONY: sql-generate
sql-generate:
	@echo "📝 Generating consolidated SQL files..."
	@npm run sql:generate
	@npm run sql:seed
	@echo "✅ SQL files generated in ./sql/"

# Deploy database to remote server (staging or production)
.PHONY: db-deploy
db-deploy: _check-db-env sql-generate
	@echo "🚀 Deploying database to $(ENV) environment..."
	@set -a && . $$(pwd)/.env.$(ENV) && [ -f $$(pwd)/.env.$(ENV).local ] && . $$(pwd)/.env.$(ENV).local; set +a && \
	./scripts/db-ssh-deploy.sh \
		$(SONO_SSH_HOST) \
		$(SONO_SSH_USER) \
		"$${SONO_SSH_PASSPHRASE}" \
		"$${DB_HOST}" \
		"$${DB_USER}" \
		"$${DB_PASSWORD}" \
		"$${DB_NAME}" \
		$(ENV)

# Check database status on remote server
.PHONY: db-status
db-status: _check-db-env
	@echo "🔍 Checking database status for $(ENV) environment..."
	@set -a && . $$(pwd)/.env.$(ENV) && [ -f $$(pwd)/.env.$(ENV).local ] && . $$(pwd)/.env.$(ENV).local; set +a && \
	echo "📋 Loaded variables from .env.$(ENV):" && \
	./scripts/db-ssh-status.sh \
		$(SONO_SSH_HOST) \
		$(SONO_SSH_USER) \
		"$${SONO_SSH_PASSPHRASE}" \
		"$${DB_HOST}" \
		"$${DB_USER}" \
		"$${DB_PASSWORD}" \
		"$${DB_NAME}"

# ==============================================================================
# Version Management
# ==============================================================================

.PHONY: bumpver
bumpver:
ifndef WHICH
	$(error WHICH is not set. Usage: make bumpver WHICH=[major|minor|patch])
endif
ifneq ($(WHICH),$(filter $(WHICH),major minor patch))
	$(error WHICH must be one of: major, minor, patch)
endif
	$(eval CURRENT := $(shell grep -oP '"version": "\K[^"]+' package.json))
	$(eval MAJOR := $(shell echo $(CURRENT) | cut -d. -f1))
	$(eval MINOR := $(shell echo $(CURRENT) | cut -d. -f2))
	$(eval PATCH := $(shell echo $(CURRENT) | cut -d. -f3))
	$(eval NEW_VER := $(if $(filter major,$(WHICH)),$(shell echo $$(($(MAJOR)+1))).0.0,$(if $(filter minor,$(WHICH)),$(MAJOR).$(shell echo $$(($(MINOR)+1))).0,$(MAJOR).$(MINOR).$(shell echo $$(($(PATCH)+1))))))
	@echo "Bumping version $(CURRENT) -> $(NEW_VER) ($(WHICH))..."
	$(eval TODAY := $(shell date +%Y-%m-%d))
	@sed -i 's/^APP_VERSION=.*/APP_VERSION=$(NEW_VER)/' .env.example .env.development .env.staging .env.production .env.development.local .env.staging.local .env.production.local
	@sed -i 's/"version": ".*"/"version": "$(NEW_VER)"/' package.json
	@sed -i "6i ## [$(NEW_VER)] - $(TODAY)\n" CHANGELOG.md
	@git add .env.example .env.development .env.staging .env.production package.json
	@git commit -m "chore: bump version to $(NEW_VER)"
	@echo "Version bumped to $(NEW_VER)"

.PHONY: release
release:
	@echo "Creating release v$(APP_VERSION)..."
	@git tag v$(APP_VERSION)
	@git push origin v$(APP_VERSION)
	@echo "Tag v$(APP_VERSION) created and pushed to origin"

.PHONY: unrelease
unrelease:
	$(eval CURRENT := $(shell grep -oP '"version": "\K[^"]+' package.json))
	@echo "Deleting tag v$(CURRENT) locally and remotely..."
	@git tag -d v$(CURRENT)
	@git push origin :refs/tags/v$(CURRENT)
	@echo "Tag v$(CURRENT) deleted"

.PHONY: run
run: db-up
	source ~/.nvm/nvm.sh && npm run dev