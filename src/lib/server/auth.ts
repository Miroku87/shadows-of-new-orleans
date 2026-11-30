import { Lucia, TimeSpan } from "lucia";
import { dev } from "$app/environment";
import { DrizzleMySQLAdapter } from "@lucia-auth/adapter-drizzle";
import { database_connection } from "$lib/database/connection";
import { characters, sessions } from "$lib/database/schema";
import { env } from "$env/dynamic/private";
import { ROLE_MASTER, ROLE_ADMIN } from "$lib/types/character";

// Initialize database connection
database_connection.initialize({
    host: env.DB_HOST || 'localhost',
    port: parseInt(env.DB_PORT || '3306'),
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'shadows_of_new_orleans',
    connectionLimit: parseInt(env.DB_CONNECTION_LIMIT || '10')
});

const db = database_connection.getDB();
const adapter = new DrizzleMySQLAdapter(db, sessions, characters);

export const auth = new Lucia(adapter, {
    sessionCookie: {
        attributes: {
            secure: !dev
        }
    },
    getUserAttributes: (attributes) => {
        return {
            id: attributes.id,
            email: attributes.email,
            role: attributes.role,
            tier: attributes.tier,
            is_master: attributes.role === ROLE_MASTER || attributes.role === ROLE_ADMIN,
            is_admin: attributes.role === ROLE_ADMIN
        };
    },
    sessionExpiresIn: new TimeSpan(1, "d")
});

declare module "lucia" {
    interface Register {
        Lucia: typeof auth;
        DatabaseUserAttributes: {
            id: number;
            email: string;
            role: 'admin' | 'master' | 'player';
            tier: string;
            is_master: boolean;
            is_admin: boolean;
        };
        UserId: number;
    }
}

export type Auth = typeof auth;
