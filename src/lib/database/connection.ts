// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { drizzle, MySql2Database } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import * as schema from './schema';

/**
 * Database connection configuration
 */
export interface DatabaseConfig {
	host: string;
	port: number;
	user: string;
	password: string;
	database: string;
	connectionLimit?: number;
}

/**
 * Drizzle database connection manager
 */
export class DatabaseConnection {
	private connection: MySql2Database<typeof schema> & {
		$client: mysql.Pool;
	} | null = null;
	private pool: import('mysql2/promise').Pool | null = null;

	/**
	 * Initialize database connection with Drizzle
	 */
	initialize(config: DatabaseConfig): void {
		if (this.connection) {
			console.warn('Database connection already initialized');
			return;
		}

		const pool_config: mysql.PoolOptions = {
			host: config.host,
			port: config.port,
			user: config.user,
			password: config.password,
			database: config.database,
			connectionLimit: config.connectionLimit || 10,
			charset: 'utf8mb4'
		}

		const log_config = { ...pool_config };
		log_config.password = log_config.password?.substring(0, 4) + '****';

		console.log("Connecting to database with this config:\n",
			JSON.stringify(log_config, undefined, "  "));

		this.pool = mysql.createPool(pool_config);

		this.connection = drizzle(this.pool, {
			schema,
			mode: 'default'
		});

		console.log('Drizzle database connection initialized');
	}

	/**
	 * Get Drizzle database instance
	 */
	getDB() {
		if (!this.connection) {
			throw new Error('Database connection not initialized. Call initialize() first.');
		}
		return this.connection;
	}

	/**
	 * Close database connection
	 */
	async close(): Promise<void> {
		if (this.pool) {
			await this.pool.end();
			this.pool = null;
			this.connection = null;
			console.log('Database connection closed');
		}
	}

	/**
	 * Check if database is connected
	 */
	isConnected(): boolean {
		return this.connection !== null;
	}
}

// Singleton instance
export const database_connection = new DatabaseConnection();