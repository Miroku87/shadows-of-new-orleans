-- Migration: Add password reset tracking table
-- Purpose: Track password reset requests for rate limiting (max 3 requests per 15 minutes per email)
-- Date: 2026-01-31

CREATE TABLE IF NOT EXISTS password_reset_requests (
  id INT PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL,
  requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ip_address VARCHAR(45) NULL COMMENT 'IPv4 or IPv6 address for audit trail',
  INDEX idx_email_requested (email, requested_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
