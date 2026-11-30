#!/usr/bin/env tsx
// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-10-10
//

/**
 * Generate environment-specific seed SQL files
 *
 * This script creates separate seed files for staging and production:
 * - Staging: includes test data (characters, stats, items)
 * - Production: only abilities (no test data)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROJECT_ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(PROJECT_ROOT, 'data');
const OUTPUT_DIR = path.join(PROJECT_ROOT, 'sql');

// Seed files configuration
const SEED_FILES = {
	abilities: [
		'insert_abilities.sql',
		'insert_ability_relations.sql'
	],
	test_data: [
		'insert_character_data.sql'
	]
};

/**
 * Clean SQL content: remove USE statements and comments
 */
const cleanSqlContent = (content: string): string => {
	return content
		.split('\n')
		.filter(line => {
			const trimmed = line.trim();
			// Keep empty lines and non-comment lines
			// Remove USE database statements
			return !trimmed.startsWith('USE ') &&
			       !(trimmed.startsWith('--') && !line.includes('INSERT'));
		})
		.join('\n')
		.trim();
};

/**
 * Generate seed SQL for a specific environment
 */
const generateSeedSql = (env: 'staging' | 'production'): string => {
	console.log(`\n📦 Generating seed SQL for: ${env.toUpperCase()}`);

	let sql = '';

	// Add header
	sql += '-- ============================================\n';
	sql += `-- Shadows of New Orleans - Seed Data (${env.toUpperCase()})\n`;
	sql += '-- Auto-generated from data/ directory\n';
	sql += `-- Generated: ${new Date().toISOString()}\n`;
	sql += '-- ============================================\n\n';

	sql += 'SET FOREIGN_KEY_CHECKS = 0;\n\n';

	// Always include abilities
	sql += '-- ============================================\n';
	sql += '-- Abilities Data\n';
	sql += '-- ============================================\n\n';

	for (const file_name of SEED_FILES.abilities) {
		const file_path = path.join(DATA_DIR, file_name);

		if (fs.existsSync(file_path)) {
			console.log(`  📄 Adding: ${file_name}`);
			const content = fs.readFileSync(file_path, 'utf8');
			const cleaned = cleanSqlContent(content);

			if (cleaned) {
				sql += `-- From: ${file_name}\n`;
				sql += cleaned + '\n\n';
			}
		} else {
			console.warn(`  ⚠️  File not found: ${file_name}`);
		}
	}

	// Include test data only for staging
	if (env === 'staging') {
		sql += '-- ============================================\n';
		sql += '-- Test Data (Staging Only)\n';
		sql += '-- ============================================\n\n';

		for (const file_name of SEED_FILES.test_data) {
			const file_path = path.join(DATA_DIR, file_name);

			if (fs.existsSync(file_path)) {
				console.log(`  📄 Adding: ${file_name}`);
				const content = fs.readFileSync(file_path, 'utf8');
				const cleaned = cleanSqlContent(content);

				if (cleaned) {
					sql += `-- From: ${file_name}\n`;
					sql += cleaned + '\n\n';
				}
			} else {
				console.warn(`  ⚠️  File not found: ${file_name}`);
			}
		}
	} else {
		sql += '-- ============================================\n';
		sql += '-- No test data in production\n';
		sql += '-- ============================================\n\n';
	}

	sql += 'SET FOREIGN_KEY_CHECKS = 1;\n';

	return sql;
};

/**
 * Main execution
 */
const main = () => {
	try {
		console.log('🚀 Starting seed SQL generation...');

		// Ensure output directory exists
		if (!fs.existsSync(OUTPUT_DIR)) {
			fs.mkdirSync(OUTPUT_DIR, { recursive: true });
		}

		// Generate staging seed
		const staging_sql = generateSeedSql('staging');
		const staging_file = path.join(OUTPUT_DIR, 'seed-staging.sql');
		fs.writeFileSync(staging_file, staging_sql, 'utf8');
		console.log(`\n✅ Staging seed written to: ${staging_file}`);
		console.log(`   Size: ${(staging_sql.length / 1024).toFixed(2)} KB`);

		// Generate production seed
		const production_sql = generateSeedSql('production');
		const production_file = path.join(OUTPUT_DIR, 'seed-production.sql');
		fs.writeFileSync(production_file, production_sql, 'utf8');
		console.log(`\n✅ Production seed written to: ${production_file}`);
		console.log(`   Size: ${(production_sql.length / 1024).toFixed(2)} KB`);

		console.log('\n✨ Seed SQL generation completed!\n');

	} catch (error) {
		console.error('❌ Error generating seed SQL:', error);
		process.exit(1);
	}
};

main();
