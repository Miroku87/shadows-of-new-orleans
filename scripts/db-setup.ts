#!/usr/bin/env tsx
// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

/**
 * Database setup script
 *
 * Usage:
 *   npm run db:setup      - Run migrations and seed data
 *   npm run db:migrate    - Run migrations only
 *   npm run db:seed       - Seed data only
 *   npm run db:reset      - Reset database completely
 */

import { config } from 'dotenv';
import { setupDatabase, runMigrations, seedDatabase, resetDatabase } from '../src/lib/database/migrate';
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
		switch (command) {
			case 'migrate':
				console.log('🔄 Running migrations...');
				await runMigrations(db_config);
				break;

			case 'seed':
				console.log('🌱 Seeding database...');
				await seedDatabase(db_config);
				break;

			case 'setup':
				console.log('🔧 Setting up database...');
				await setupDatabase(db_config);
				break;

			case 'reset':
				console.log('⚠️  This will completely reset the database!');
				console.log('🗑️  Resetting in 3 seconds...');
				await new Promise(resolve => setTimeout(resolve, 3000));
				await resetDatabase(db_config);
				break;

			default:
				console.log('Usage:');
				console.log('  tsx scripts/db-setup.ts migrate  - Run migrations only');
				console.log('  tsx scripts/db-setup.ts seed     - Seed data only');
				console.log('  tsx scripts/db-setup.ts setup    - Run migrations and seed');
				console.log('  tsx scripts/db-setup.ts reset    - Reset database completely');
				process.exit(1);
		}

		console.log('✨ Done!');
		process.exit(0);
	} catch (error) {
		console.error('💥 Error:', error);
		process.exit(1);
	}
}

main();