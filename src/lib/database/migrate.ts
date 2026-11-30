// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { migrate } from 'drizzle-orm/mysql2/migrator';
import { database_connection, type DatabaseConfig } from './connection';
import mysql from 'mysql2/promise';
import fs from 'fs';

/**
 * Run database migrations
 */
export async function runMigrations(config: DatabaseConfig): Promise<void> {
	console.log('🚀 Starting database migrations...');

	try {
		// Initialize database connection
		database_connection.initialize(config);
		const db = database_connection.getDB();

		// Run migrations
		await migrate(db, { migrationsFolder: 'drizzle/migrations' });

		console.log('✅ Database migrations completed successfully');
	} catch (error) {
		console.error('❌ Migration failed:', error);
		throw error;
	}
}

/**
 * Initialize database with seed data from existing SQL files
 */
export async function seedDatabase(config: DatabaseConfig): Promise<void> {
	console.log('🌱 Starting database seeding...');

	try {
		// Create raw MySQL connection for seeding
		const connection = await mysql.createConnection({
			host: config.host,
			port: config.port,
			user: config.user,
			password: config.password,
			database: config.database,
			multipleStatements: true
		});

		// Read and execute seed files in order
		const seed_files = [
			'data/insert_abilities.sql',
			'data/insert_abilities_advanced.sql',
			'data/insert_abilities_gifted.sql',
			'data/insert_ability_relations.sql',
			'data/insert_character_data.sql',
			'data/insert_wild_magic_effects.sql'
		];

		for (const file_path of seed_files) {
			if (fs.existsSync(file_path)) {
				console.log(`📄 Executing ${file_path}...`);
				const sql = fs.readFileSync(file_path, 'utf8');

				// Remove USE database statements as we're already connected
				const cleaned_sql = sql.replace(/USE\s+\w+;?\s*/gi, '').trim();

				if (cleaned_sql) {
					const lines = cleaned_sql.split("\n");
					let statements: string[][] = [];
					lines.forEach(line => {
						if (line.trim() === "" || line.startsWith("--")) return;

						if (/^(INSERT|UPDATE|DELETE|CREATE|DROP|ALTER).*/.test(line)) {
							statements.push([]);
						}

						let last_statement = statements[statements.length - 1];
						if (!last_statement) return;

						last_statement.push(line);
					});

					// Execute each statement separately
					for (const statement of statements) {
						if (!statement || statement.length === 0) continue;

						try {
							const finalStatement = statement.join("\n");
							await connection.execute(finalStatement);
							console.log(`✅ Executed: ${finalStatement.substring(0, 80)}...`);
						} catch (error) {
							console.error(`❌ Failed statement: ${statement.join("\n").substring(0, 100)}...`);
							console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
							throw error;
						}

					}
				}
			} else {
				console.warn(`⚠️  Seed file not found: ${file_path}`);
			}
		}

		await connection.end();
		console.log('✅ Database seeding completed successfully');
	} catch (error) {
		console.error('❌ Seeding failed:', error);
		throw error;
	}
}

/**
 * Full database setup: migrations + seeding
 */
export async function setupDatabase(config: DatabaseConfig): Promise<void> {
	console.log('🔧 Setting up database...');

	try {
		await runMigrations(config);
		await seedDatabase(config);
		console.log('🎉 Database setup completed successfully!');
	} catch (error) {
		console.error('💥 Database setup failed:', error);
		throw error;
	} finally {
		await database_connection.close();
	}
}

/**
 * Reset database (drop all tables and recreate)
 */
export async function resetDatabase(config: DatabaseConfig): Promise<void> {
	console.log('🗑️  Resetting database...');

	try {
		// Create raw MySQL connection
		const connection = await mysql.createConnection({
			host: config.host,
			port: config.port,
			user: config.user,
			password: config.password,
			database: config.database
		});

		// Drop all tables
		const [tables] = await connection.execute<any[]>(
			"SELECT table_name FROM information_schema.tables WHERE table_schema = ?",
			[config.database]
		);

		// Disable foreign key checks
		await connection.execute('SET FOREIGN_KEY_CHECKS = 0');

		// Drop each table
		for (const table of tables) {
			await connection.execute(`DROP TABLE IF EXISTS \`${table.TABLE_NAME}\``);
		}

		// Re-enable foreign key checks
		await connection.execute('SET FOREIGN_KEY_CHECKS = 1');

		await connection.end();

		// Run full setup
		await setupDatabase(config);

		console.log('🔄 Database reset completed successfully!');
	} catch (error) {
		console.error('❌ Database reset failed:', error);
		throw error;
	}
}