// Test setup file
import { beforeAll, afterAll } from 'vitest';
import dotenv from 'dotenv';
import { database_connection } from '$lib/database/connection';

// Load environment variables for testing (development env, with local overrides)
dotenv.config({ path: '.env.development' });
dotenv.config({ path: '.env.development.local', override: true });

beforeAll(async () => {
	// Initialize database connection for tests
	database_connection.initialize({
		host: process.env.DB_HOST || 'localhost',
		port: Number(process.env.DB_PORT) || 3306,
		user: process.env.DB_USER || 'root',
		password: process.env.DB_PASSWORD || 'root',
		database: process.env.DB_NAME || 'shadows_of_new_orleans',
		connectionLimit: 5
	});
});

afterAll(async () => {
	// Close database connection after all tests
	await database_connection.close();
});