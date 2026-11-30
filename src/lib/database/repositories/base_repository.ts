// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { database_connection } from '../connection';
import type { DatabaseConnection } from '../connection';

/**
 * Base repository class with common database operations
 */
export abstract class BaseRepository {
	protected db: DatabaseConnection;

	constructor() {
		this.db = database_connection;
	}

	/**
	 * Get Drizzle database instance
	 */
	protected getDB() {
		return this.db.getDB();
	}

	/**
	 * Check if database is connected
	 */
	protected ensureConnection(): void {
		if (!this.db.isConnected()) {
			throw new Error('Database connection not initialized');
		}
	}

	/**
	 * Build WHERE clause from filters
	 */
	protected buildWhereClause(filters: Record<string, any>, tableAlias?: string): { sql: string; params: any[] } {
		const conditions: string[] = [];
		const params: any[] = [];

		for (const [key, value] of Object.entries(filters)) {
			if (value !== undefined && value !== null) {
				const column = tableAlias ? `${tableAlias}.${key}` : key;
				conditions.push(`${column} = ?`);
				params.push(value);
			}
		}

		return {
			sql: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
			params
		};
	}

	/**
	 * Build LIMIT clause
	 */
	protected buildLimitClause(limit?: number, offset?: number): { sql: string; params: any[] } {
		if (!limit) {
			return { sql: '', params: [] };
		}

		if (offset) {
			return { sql: 'LIMIT ? OFFSET ?', params: [limit, offset] };
		}

		return { sql: 'LIMIT ?', params: [limit] };
	}

	/**
	 * Build ORDER BY clause
	 */
	protected buildOrderByClause(orderBy?: string, direction: 'ASC' | 'DESC' = 'ASC'): string {
		return orderBy ? `ORDER BY ${orderBy} ${direction}` : '';
	}
}