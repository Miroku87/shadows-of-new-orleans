// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-10-23
//

/**
 * Test data cleanup utilities
 *
 * Provides functions to clean up test data from the database and reset autoincrement counters.
 * This is useful for:
 * - Cleaning up after failed tests that didn't complete their afterEach hooks
 * - Resetting the database to a clean state during development
 * - Preventing ID counter bloat from test data
 */

import mysql from 'mysql2/promise';
import type { DatabaseConfig } from '$lib/database/connection';

const TEST_PATTERNS = {
	characters: [
		'TestChatUser-%',
		'TestDiceUser-%',
		'TestPresenceUser-%',
		'TestMasterUser-%',
		'TestAPIPlayer-%',
		'TestAPIMaster-%',
		'TestExportHTML-%',
		'TestStatsChar-%',
		'TestCharacter-%',
		'DefaultsChar-%',
		'DeleteTestChar-%',
		'RecipientUser-%',
		'SecondPresenceUser-%'
	],
	locations: [
		'test-chat-location-%',
		'test-dice-location-%',
		'test-presence-location-%',
		'test-note-location-%',
		'test-api-location-%',
		'test-export-html-%',
		'empty-location-%',
		'second-location-%'
	]
};

const TABLES_WITH_AUTOINCREMENT = [
	'characters',
	'character_skills',
	'character_items',
	'character_contacts',
	'characters_settings',
	'character_abilities',
	'abilities',
	'chat_messages',
	'dice_rolls',
	'whisper_recipients',
	'item_usages',
	'character_presence',
	'locations',
	'location_master_notes'
];

/**
 * Clean all test data from the database
 */
export async function cleanTestData(config: DatabaseConfig): Promise<void> {
	const connection = await mysql.createConnection({
		host: config.host,
		port: config.port,
		user: config.user,
		password: config.password,
		database: config.database
	});

	try {
		await connection.execute('SET FOREIGN_KEY_CHECKS = 0');

		// Delete test locations (CASCADE will handle related data)
		console.log('🧹 Cleaning test locations...');
		for (const pattern of TEST_PATTERNS.locations) {
			const [result] = await connection.execute(
				'DELETE FROM locations WHERE handle LIKE ?',
				[pattern]
			);
			const deleted_count = (result as any).affectedRows;
			if (deleted_count > 0) {
				console.log(`  ✓ Deleted ${deleted_count} locations matching "${pattern}"`);
			}
		}

		// Delete test characters (CASCADE will handle related data)
		console.log('🧹 Cleaning test characters...');
		for (const pattern of TEST_PATTERNS.characters) {
			const [result] = await connection.execute(
				'DELETE FROM characters WHERE name LIKE ?',
				[pattern]
			);
			const deleted_count = (result as any).affectedRows;
			if (deleted_count > 0) {
				console.log(`  ✓ Deleted ${deleted_count} characters matching "${pattern}"`);
			}
		}

		await connection.execute('SET FOREIGN_KEY_CHECKS = 1');

		console.log('✅ Test data cleanup completed');
	} catch (error) {
		console.error('❌ Error during test data cleanup:', error);
		throw error;
	} finally {
		await connection.end();
	}
}

/**
 * Reset autoincrement counters for all tables
 */
export async function resetAutoincrement(config: DatabaseConfig): Promise<void> {
	const connection = await mysql.createConnection({
		host: config.host,
		port: config.port,
		user: config.user,
		password: config.password,
		database: config.database
	});

	try {
		console.log('🔄 Resetting autoincrement counters...');

		for (const table of TABLES_WITH_AUTOINCREMENT) {
			// Get the max ID in the table
			const [rows] = await connection.execute<any[]>(
				`SELECT MAX(id) as max_id FROM ${table}`
			);
			const max_id = rows[0]?.max_id || 0;
			const next_id = max_id + 1;

			// Reset autoincrement to max_id + 1 (or 1 if table is empty)
			await connection.execute(
				`ALTER TABLE ${table} AUTO_INCREMENT = ${next_id}`
			);
			console.log(`  ✓ Reset ${table} autoincrement to ${next_id}`);
		}

		console.log('✅ Autoincrement reset completed');
	} catch (error) {
		console.error('❌ Error during autoincrement reset:', error);
		throw error;
	} finally {
		await connection.end();
	}
}

/**
 * Clean test data AND reset autoincrement counters
 */
export async function cleanAndReset(config: DatabaseConfig): Promise<void> {
	console.log('🚀 Starting full cleanup and reset...\n');
	await cleanTestData(config);
	console.log('');
	await resetAutoincrement(config);
	console.log('\n🎉 Full cleanup and reset completed!');
}

/**
 * Get count of test records in the database
 */
export async function getTestDataCount(config: DatabaseConfig): Promise<{
	characters: number;
	locations: number;
}> {
	const connection = await mysql.createConnection({
		host: config.host,
		port: config.port,
		user: config.user,
		password: config.password,
		database: config.database
	});

	try {
		let character_count = 0;
		let location_count = 0;

		// Count test characters
		for (const pattern of TEST_PATTERNS.characters) {
			const [rows] = await connection.execute<any[]>(
				'SELECT COUNT(*) as count FROM characters WHERE name LIKE ?',
				[pattern]
			);
			character_count += rows[0]?.count || 0;
		}

		// Count test locations
		for (const pattern of TEST_PATTERNS.locations) {
			const [rows] = await connection.execute<any[]>(
				'SELECT COUNT(*) as count FROM locations WHERE handle LIKE ?',
				[pattern]
			);
			location_count += rows[0]?.count || 0;
		}

		return { characters: character_count, locations: location_count };
	} finally {
		await connection.end();
	}
}
