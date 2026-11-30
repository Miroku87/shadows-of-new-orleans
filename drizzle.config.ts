// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import type { Config } from 'drizzle-kit';
import { config } from 'dotenv';

// Load environment variables (development env, with local overrides)
config({ path: '.env.development' });
config({ path: '.env.development.local', override: true });

export default {
	schema: './src/lib/database/schema.ts',
	out: './drizzle/migrations',
	dialect: 'mysql',
	dbCredentials: {
		host: process.env.DB_HOST || 'localhost',
		port: parseInt(process.env.DB_PORT || '3306'),
		user: process.env.DB_USER || 'root',
		password: process.env.DB_PASSWORD || '',
		database: process.env.DB_NAME || 'shadows_of_new_orleans'
	},
	verbose: true,
	strict: true
} satisfies Config;