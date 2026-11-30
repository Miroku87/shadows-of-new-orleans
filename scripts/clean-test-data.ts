#!/usr/bin/env tsx
// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-10-23
//

/**
 * Clean test data script
 *
 * Usage:
 *   npm run db:clean-test-data     - Clean only test data
 *   npm run db:reset-autoincrement - Reset only autoincrement counters
 *   npm run db:clean-all           - Clean test data AND reset autoincrement
 */

import { config } from 'dotenv';
import { cleanTestData, resetAutoincrement, cleanAndReset, getTestDataCount } from '../tests/helpers/cleanup';
import type { DatabaseConfig } from '../src/lib/database/connection';

// Load environment variables (development env, with local overrides)
config({ path: '.env.development' });
config({ path: '.env.development.local', override: true });

// Database configuration from environment
const db_config: DatabaseConfig = {
	host: process.env.DB_HOST || 'localhost',
	port: parseInt(process.env.DB_PORT || '3306'),
	user: process.env.DB_USER || 'root',
	password: process.env.DB_PASSWORD || '',
	database: process.env.DB_NAME || 'shadows_of_new_orleans',
	connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT || '10')
};

async function main() {
	const command = process.argv[2];

	try {
		// Show test data count before cleanup
		console.log('📊 Checking test data...\n');
		const before_count = await getTestDataCount(db_config);
		console.log(`Found ${before_count.characters} test characters`);
		console.log(`Found ${before_count.locations} test locations\n`);

		if (before_count.characters === 0 && before_count.locations === 0) {
			console.log('✨ No test data found. Database is already clean!\n');
			if (command !== 'reset' && command !== 'all') {
				process.exit(0);
			}
		}

		switch (command) {
			case 'clean':
				console.log('🧹 Cleaning test data only...\n');
				await cleanTestData(db_config);
				break;

			case 'reset':
				console.log('🔄 Resetting autoincrement counters only...\n');
				await resetAutoincrement(db_config);
				break;

			case 'all':
				await cleanAndReset(db_config);
				break;

			default:
				console.log('Usage:');
				console.log('  tsx scripts/clean-test-data.ts clean  - Clean only test data');
				console.log('  tsx scripts/clean-test-data.ts reset  - Reset only autoincrement counters');
				console.log('  tsx scripts/clean-test-data.ts all    - Clean test data AND reset autoincrement');
				console.log('');
				console.log('Or use npm scripts:');
				console.log('  npm run db:clean-test-data     - Clean only test data');
				console.log('  npm run db:reset-autoincrement - Reset only autoincrement counters');
				console.log('  npm run db:clean-all           - Clean test data AND reset autoincrement');
				process.exit(1);
		}

		// Show test data count after cleanup
		if (command === 'clean' || command === 'all') {
			console.log('\n📊 Verifying cleanup...\n');
			const after_count = await getTestDataCount(db_config);
			console.log(`Remaining test characters: ${after_count.characters}`);
			console.log(`Remaining test locations: ${after_count.locations}`);

			if (after_count.characters === 0 && after_count.locations === 0) {
				console.log('\n✨ Database is clean!');
			} else {
				console.warn('\n⚠️  Warning: Some test data still remains');
			}
		}

		console.log('\n✨ Done!');
		process.exit(0);
	} catch (error) {
		console.error('\n💥 Error:', error);
		process.exit(1);
	}
}

main();
