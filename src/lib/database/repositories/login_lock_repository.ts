import { eq, gt, inArray } from 'drizzle-orm';
import { database_connection } from '../connection';
import { login_lock, characters, sessions } from '../schema';
import type { LoginLockState, LoginAllowedResult, LoginLockPublicInfo } from '$lib/types/admin';
import { ROLE_ADMIN, ROLE_MASTER } from '$lib/types/character';

/**
 * Parses allowed_character_ids JSON string to number array
 */
const parseAllowedIds = (value: string | null): number[] => {
	if (!value) return [];
	try {
		const parsed = JSON.parse(value);
		if (Array.isArray(parsed)) return parsed;
		return [];
	} catch {
		return [];
	}
};

/**
 * Maps a DB row to LoginLockState
 */
const mapRowToState = (row: typeof login_lock.$inferSelect): LoginLockState => ({
	is_active: row.is_active === 1,
	allow_masters: row.allow_masters === 1,
	allowed_character_ids: parseAllowedIds(row.allowed_character_ids),
	start_at: row.start_at,
	reopen_at: row.reopen_at,
	locked_by: row.locked_by,
	created_at: row.created_at,
});

/**
 * Repository for login lock operations
 */
export class LoginLockRepository {
	private db: ReturnType<typeof database_connection.getDB>;

	constructor() {
		this.db = database_connection.getDB();
	}

	/**
	 * Get the currently active lock, or null if no lock is active.
	 * Automatically deactivates expired locks (reopen_at in the past).
	 */
	async getActiveLock(): Promise<LoginLockState | null> {
		const rows = await this.db
			.select()
			.from(login_lock)
			.where(eq(login_lock.is_active, 1))
			.limit(1);

		if (rows.length === 0) return null;

		const row = rows[0];
		const now = new Date();

		// Auto-deactivate if reopen_at has passed
		if (row.reopen_at && row.reopen_at <= now) {
			await this.deactivateLock();
			return null;
		}

		return mapRowToState(row);
	}

	/**
	 * Activate a new login lock, deactivating any previous ones
	 */
	async activateLock(data: {
		allow_masters: boolean;
		allowed_character_ids: number[];
		start_at: Date;
		reopen_at: Date | null;
		locked_by: number;
	}): Promise<LoginLockState> {
		// Deactivate existing locks
		await this.deactivateLock();

		const now = new Date();
		const allowed_ids_json = data.allowed_character_ids.length > 0
			? JSON.stringify(data.allowed_character_ids)
			: null;

		await this.db.insert(login_lock).values({
			is_active: 1,
			allow_masters: data.allow_masters ? 1 : 0,
			allowed_character_ids: allowed_ids_json,
			start_at: data.start_at,
			reopen_at: data.reopen_at,
			locked_by: data.locked_by,
			created_at: now,
		});

		// Return the state directly (avoid getActiveLock which auto-deactivates expired locks)
		return {
			is_active: true,
			allow_masters: data.allow_masters,
			allowed_character_ids: data.allowed_character_ids,
			start_at: data.start_at,
			reopen_at: data.reopen_at,
			locked_by: data.locked_by,
			created_at: now,
		};
	}

	/**
	 * Deactivate all active locks
	 */
	async deactivateLock(): Promise<void> {
		await this.db
			.update(login_lock)
			.set({ is_active: 0 })
			.where(eq(login_lock.is_active, 1));
	}

	/**
	 * Check if login is allowed for a given character and role.
	 * Admins are always allowed. Auto-deactivates expired locks.
	 */
	async isLoginAllowed(character_id: number, role: string): Promise<LoginAllowedResult> {
		// Admins can always log in
		if (role === ROLE_ADMIN) {
			return { allowed: true, lock: null };
		}

		const lock = await this.getActiveLock();

		// No active lock
		if (!lock) {
			return { allowed: true, lock: null };
		}

		const now = new Date();

		// Lock exists but hasn't started yet
		if (lock.start_at > now) {
			return { allowed: true, lock };
		}

		// Lock is in effect - check permissions
		if (role === ROLE_MASTER && lock.allow_masters) {
			return { allowed: true, lock };
		}

		if (lock.allowed_character_ids.includes(character_id)) {
			return { allowed: true, lock };
		}

		return { allowed: false, lock };
	}

	/**
	 * Get public lock info for the login form (no sensitive details)
	 */
	async getPublicLockInfo(): Promise<LoginLockPublicInfo> {
		const lock = await this.getActiveLock();

		if (!lock) {
			return { is_locked: false, start_at: null, reopen_at: null };
		}

		const now = new Date();
		const is_effective = lock.start_at <= now;

		return {
			is_locked: is_effective,
			start_at: lock.start_at.toISOString(),
			reopen_at: lock.reopen_at?.toISOString() ?? null,
		};
	}

	/**
	 * Get all session user IDs that are NOT allowed to remain logged in during a lock.
	 * Returns character IDs of users who should be force-disconnected.
	 */
	async getUnauthorizedSessionCharacterIds(lock: LoginLockState): Promise<number[]> {
		const now = new Date();
		const rows = await this.db
			.selectDistinct({
				user_id: sessions.userId,
				role: characters.role,
			})
			.from(sessions)
			.innerJoin(characters, eq(characters.id, sessions.userId))
			.where(gt(sessions.expiresAt, now));

		const unauthorized_ids: number[] = [];

		for (const row of rows) {
			if (row.role === ROLE_ADMIN) continue;
			if (row.role === ROLE_MASTER && lock.allow_masters) continue;
			if (lock.allowed_character_ids.includes(row.user_id)) continue;
			unauthorized_ids.push(row.user_id);
		}

		return unauthorized_ids;
	}

	/**
	 * Delete sessions for specific character IDs
	 */
	async deleteSessionsForCharacters(character_ids: number[]): Promise<void> {
		if (character_ids.length === 0) return;

		await this.db
			.delete(sessions)
			.where(inArray(sessions.userId, character_ids));
	}
}
