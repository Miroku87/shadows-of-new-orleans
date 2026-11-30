#!/usr/bin/env tsx
// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-10-10
//

/**
 * Generate consolidated SQL schema from Drizzle migrations
 *
 * This script reads all migration files in drizzle/migrations/
 * and consolidates them into a single schema.sql file for remote deployment.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROJECT_ROOT = path.resolve(__dirname, '..');
const MIGRATIONS_DIR = path.join(PROJECT_ROOT, 'drizzle', 'migrations');
const OUTPUT_FILE = path.join(PROJECT_ROOT, 'sql', 'schema.sql');

/**
 * Read all migration files and consolidate them
 */
const consolidateMigrations = (): string => {
	console.log('📁 Reading migrations from:', MIGRATIONS_DIR);

	// Read all .sql files in migrations directory
	const files = fs.readdirSync(MIGRATIONS_DIR)
		.filter(file => file.endsWith('.sql'))
		.sort(); // Sort alphabetically (Drizzle uses numbered prefixes)

	console.log(`📋 Found ${files.length} migration files`);

	let consolidated_sql = '';

	// Add header
	consolidated_sql += '-- ============================================\n';
	consolidated_sql += '-- Shadows of New Orleans - Database Schema\n';
	consolidated_sql += '-- Auto-generated from Drizzle migrations\n';
	consolidated_sql += `-- Generated: ${new Date().toISOString()}\n`;
	consolidated_sql += '-- ============================================\n\n';

	consolidated_sql += 'SET FOREIGN_KEY_CHECKS = 0;\n\n';

	// Process each migration file
	for (const file of files) {
		console.log(`📄 Processing: ${file}`);

		const file_path = path.join(MIGRATIONS_DIR, file);
		const content = fs.readFileSync(file_path, 'utf8');

		// Add migration header
		consolidated_sql += `-- ============================================\n`;
		consolidated_sql += `-- Migration: ${file}\n`;
		consolidated_sql += `-- ============================================\n\n`;

		// Clean up the SQL:
		// 1. Remove Drizzle statement breakpoints (--> statement-breakpoint)
		// 2. Keep all CREATE, ALTER, INSERT, UPDATE, DELETE statements
		const cleaned_content = content
			.split('\n')
			.filter(line => !line.trim().startsWith('--> statement-breakpoint'))
			.join('\n');

		consolidated_sql += cleaned_content.trim() + '\n\n';
	}

	consolidated_sql += 'SET FOREIGN_KEY_CHECKS = 1;\n';

	return consolidated_sql;
};

/**
 * Main execution
 */
const main = () => {
	try {
		console.log('🚀 Starting SQL consolidation...\n');

		// Ensure output directory exists
		const output_dir = path.dirname(OUTPUT_FILE);
		if (!fs.existsSync(output_dir)) {
			fs.mkdirSync(output_dir, { recursive: true });
		}

		// Generate consolidated SQL
		const sql = consolidateMigrations();

		// Write to output file
		fs.writeFileSync(OUTPUT_FILE, sql, 'utf8');

		console.log(`\n✅ Consolidated SQL schema written to: ${OUTPUT_FILE}`);
		console.log(`📊 Total size: ${(sql.length / 1024).toFixed(2)} KB\n`);

	} catch (error) {
		console.error('❌ Error generating consolidated SQL:', error);
		process.exit(1);
	}
};

main();
