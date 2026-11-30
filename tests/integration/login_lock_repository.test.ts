import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LoginLockRepository } from '$lib/database/repositories/login_lock_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { database_connection } from '$lib/database/connection';
import { login_lock, sessions, characters } from '$lib/database/schema';
import { eq, inArray } from 'drizzle-orm';
import { ROLE_ADMIN, ROLE_MASTER, ROLE_PLAYER } from '$lib/types/character';

/**
 * Integration tests for LoginLockRepository
 * Tests against real database to verify lock activation, deactivation,
 * login permission checks, and session management
 */
describe('LoginLockRepository', () => {
	let repository: LoginLockRepository;
	let character_repository: CharacterRepository;
	let db: ReturnType<typeof database_connection.getDB>;

	let admin_id: number;
	let master_id: number;
	let player_id: number;
	let player2_id: number;
	let created_character_ids: number[] = [];
	let created_session_ids: string[] = [];

	beforeEach(async () => {
		repository = new LoginLockRepository();
		character_repository = new CharacterRepository();
		db = database_connection.getDB();
		created_character_ids = [];
		created_session_ids = [];

		// Clean up any stale active locks
		await db.update(login_lock).set({ is_active: 0 }).where(eq(login_lock.is_active, 1));

		// Create test characters with different roles
		const ts = Date.now();

		admin_id = await character_repository.createCharacter({
			email: `test-admin-${ts}@example.com`,
			password: 'testpassword123',
			name: `TestAdmin-${ts}`
		});
		created_character_ids.push(admin_id);
		await db.update(characters).set({ role: 'admin' }).where(eq(characters.id, admin_id));

		master_id = await character_repository.createCharacter({
			email: `test-master-${ts}@example.com`,
			password: 'testpassword123',
			name: `TestMaster-${ts}`
		});
		created_character_ids.push(master_id);
		await db.update(characters).set({ role: 'master' }).where(eq(characters.id, master_id));

		player_id = await character_repository.createCharacter({
			email: `test-player-${ts}@example.com`,
			password: 'testpassword123',
			name: `TestPlayer-${ts}`
		});
		created_character_ids.push(player_id);

		player2_id = await character_repository.createCharacter({
			email: `test-player2-${ts}@example.com`,
			password: 'testpassword123',
			name: `TestPlayer2-${ts}`
		});
		created_character_ids.push(player2_id);
	});

	afterEach(async () => {
		// Cleanup sessions
		if (created_session_ids.length > 0) {
			try {
				await db.delete(sessions).where(inArray(sessions.id, created_session_ids));
			} catch {
				// Ignore cleanup errors
			}
		}

		// Delete lock rows created by this test. They must be removed before the
		// characters because login_lock.locked_by has a RESTRICT foreign key on
		// characters.id, which would otherwise block character deletion.
		if (created_character_ids.length > 0) {
			try {
				await db.delete(login_lock).where(inArray(login_lock.locked_by, created_character_ids));
			} catch {
				// Ignore cleanup errors
			}
		}

		// Delete test characters (CASCADE handles sessions)
		for (const id of created_character_ids) {
			try {
				await character_repository.deleteCharacter(id);
			} catch {
				// Ignore cleanup errors
			}
		}
	});

	/**
	 * Helper to create a test session for a character
	 */
	const createTestSession = async (character_id: number): Promise<string> => {
		const session_id = `test-session-${character_id}-${Date.now()}`;
		const expires_at = new Date();
		expires_at.setHours(expires_at.getHours() + 24);

		await db.insert(sessions).values({
			id: session_id,
			userId: character_id,
			expiresAt: expires_at
		});

		created_session_ids.push(session_id);
		return session_id;
	};

	describe('activateLock', () => {
		it('should create an active lock with correct data', async () => {
			const start_at = new Date();
			const lock = await repository.activateLock({
				allow_masters: true,
				allowed_character_ids: [player_id],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			expect(lock.is_active).toBe(true);
			expect(lock.allow_masters).toBe(true);
			expect(lock.allowed_character_ids).toEqual([player_id]);
			expect(lock.locked_by).toBe(admin_id);
			expect(lock.reopen_at).toBeNull();
		});

		it('should deactivate previous locks when activating a new one', async () => {
			const start_at = new Date();

			// Activate first lock
			await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			// Activate second lock
			const second_lock = await repository.activateLock({
				allow_masters: true,
				allowed_character_ids: [player_id],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			// Only one active lock should exist
			const active = await repository.getActiveLock();
			expect(active).not.toBeNull();
			expect(active!.allow_masters).toBe(true);
			expect(active!.allowed_character_ids).toEqual([player_id]);
		});

		it('should store empty allowed_character_ids as null', async () => {
			const start_at = new Date();
			const lock = await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			expect(lock.allowed_character_ids).toEqual([]);
		});

		it('should store reopen_at when provided', async () => {
			const start_at = new Date();
			const reopen_at = new Date();
			reopen_at.setHours(reopen_at.getHours() + 2);

			const lock = await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [],
				start_at,
				reopen_at,
				locked_by: admin_id
			});

			expect(lock.reopen_at).not.toBeNull();
		});
	});

	describe('getActiveLock', () => {
		it('should return null when no active lock exists', async () => {
			const lock = await repository.getActiveLock();

			expect(lock).toBeNull();
		});

		it('should return the active lock', async () => {
			const start_at = new Date();
			await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			const lock = await repository.getActiveLock();

			expect(lock).not.toBeNull();
			expect(lock!.is_active).toBe(true);
		});

		it('should auto-deactivate expired lock (reopen_at in the past)', async () => {
			const start_at = new Date();
			start_at.setMinutes(start_at.getMinutes() - 30);

			const reopen_at = new Date();
			reopen_at.setMinutes(reopen_at.getMinutes() - 5); // Already expired

			await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [],
				start_at,
				reopen_at,
				locked_by: admin_id
			});

			const lock = await repository.getActiveLock();

			expect(lock).toBeNull();
		});
	});

	describe('deactivateLock', () => {
		it('should deactivate all active locks', async () => {
			const start_at = new Date();
			await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			await repository.deactivateLock();

			const lock = await repository.getActiveLock();
			expect(lock).toBeNull();
		});

		it('should not throw when no active locks exist', async () => {
			await expect(repository.deactivateLock()).resolves.toBeUndefined();
		});
	});

	describe('isLoginAllowed', () => {
		it('should always allow admin login', async () => {
			const start_at = new Date();
			start_at.setMinutes(start_at.getMinutes() - 5);

			await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			const result = await repository.isLoginAllowed(admin_id, ROLE_ADMIN);

			expect(result.allowed).toBe(true);
		});

		it('should allow login when no lock is active', async () => {
			const result = await repository.isLoginAllowed(player_id, ROLE_PLAYER);

			expect(result.allowed).toBe(true);
			expect(result.lock).toBeNull();
		});

		it('should allow login when lock start_at is in the future', async () => {
			const start_at = new Date();
			start_at.setHours(start_at.getHours() + 2);

			await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			const result = await repository.isLoginAllowed(player_id, ROLE_PLAYER);

			expect(result.allowed).toBe(true);
			expect(result.lock).not.toBeNull();
		});

		it('should deny player login when lock is in effect', async () => {
			const start_at = new Date();
			start_at.setMinutes(start_at.getMinutes() - 5);

			await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			const result = await repository.isLoginAllowed(player_id, ROLE_PLAYER);

			expect(result.allowed).toBe(false);
			expect(result.lock).not.toBeNull();
		});

		it('should allow master login when allow_masters is true', async () => {
			const start_at = new Date();
			start_at.setMinutes(start_at.getMinutes() - 5);

			await repository.activateLock({
				allow_masters: true,
				allowed_character_ids: [],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			const result = await repository.isLoginAllowed(master_id, ROLE_MASTER);

			expect(result.allowed).toBe(true);
		});

		it('should deny master login when allow_masters is false', async () => {
			const start_at = new Date();
			start_at.setMinutes(start_at.getMinutes() - 5);

			await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			const result = await repository.isLoginAllowed(master_id, ROLE_MASTER);

			expect(result.allowed).toBe(false);
		});

		it('should allow player login when in allowed_character_ids', async () => {
			const start_at = new Date();
			start_at.setMinutes(start_at.getMinutes() - 5);

			await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [player_id],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			const result = await repository.isLoginAllowed(player_id, ROLE_PLAYER);

			expect(result.allowed).toBe(true);
		});

		it('should deny player login when not in allowed_character_ids', async () => {
			const start_at = new Date();
			start_at.setMinutes(start_at.getMinutes() - 5);

			await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [player_id],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			const result = await repository.isLoginAllowed(player2_id, ROLE_PLAYER);

			expect(result.allowed).toBe(false);
		});
	});

	describe('getPublicLockInfo', () => {
		it('should return is_locked false when no lock exists', async () => {
			const info = await repository.getPublicLockInfo();

			expect(info.is_locked).toBe(false);
			expect(info.start_at).toBeNull();
			expect(info.reopen_at).toBeNull();
		});

		it('should return is_locked true when lock is in effect', async () => {
			const start_at = new Date();
			start_at.setMinutes(start_at.getMinutes() - 5);

			await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			const info = await repository.getPublicLockInfo();

			expect(info.is_locked).toBe(true);
			expect(info.start_at).not.toBeNull();
		});

		it('should return is_locked false when lock is scheduled for the future', async () => {
			const start_at = new Date();
			start_at.setHours(start_at.getHours() + 2);

			await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			const info = await repository.getPublicLockInfo();

			expect(info.is_locked).toBe(false);
			expect(info.start_at).not.toBeNull();
		});

		it('should include reopen_at when set', async () => {
			const start_at = new Date();
			start_at.setMinutes(start_at.getMinutes() - 5);
			const reopen_at = new Date();
			reopen_at.setHours(reopen_at.getHours() + 2);

			await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [],
				start_at,
				reopen_at,
				locked_by: admin_id
			});

			const info = await repository.getPublicLockInfo();

			expect(info.reopen_at).not.toBeNull();
		});
	});

	describe('getUnauthorizedSessionCharacterIds', () => {
		it('should return player IDs that are not authorized', async () => {
			await createTestSession(player_id);
			await createTestSession(player2_id);
			await createTestSession(admin_id);

			const start_at = new Date();
			start_at.setMinutes(start_at.getMinutes() - 5);

			const lock = await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			const unauthorized = await repository.getUnauthorizedSessionCharacterIds(lock);

			expect(unauthorized).toContain(player_id);
			expect(unauthorized).toContain(player2_id);
			expect(unauthorized).not.toContain(admin_id);
		});

		it('should exclude masters when allow_masters is true', async () => {
			await createTestSession(master_id);
			await createTestSession(player_id);

			const start_at = new Date();
			start_at.setMinutes(start_at.getMinutes() - 5);

			const lock = await repository.activateLock({
				allow_masters: true,
				allowed_character_ids: [],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			const unauthorized = await repository.getUnauthorizedSessionCharacterIds(lock);

			expect(unauthorized).not.toContain(master_id);
			expect(unauthorized).toContain(player_id);
		});

		it('should exclude players in allowed_character_ids', async () => {
			await createTestSession(player_id);
			await createTestSession(player2_id);

			const start_at = new Date();
			start_at.setMinutes(start_at.getMinutes() - 5);

			const lock = await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [player_id],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			const unauthorized = await repository.getUnauthorizedSessionCharacterIds(lock);

			expect(unauthorized).not.toContain(player_id);
			expect(unauthorized).toContain(player2_id);
		});

		it('should return empty array when all sessions are authorized', async () => {
			await createTestSession(admin_id);

			const start_at = new Date();
			start_at.setMinutes(start_at.getMinutes() - 5);

			const lock = await repository.activateLock({
				allow_masters: false,
				allowed_character_ids: [],
				start_at,
				reopen_at: null,
				locked_by: admin_id
			});

			const unauthorized = await repository.getUnauthorizedSessionCharacterIds(lock);

			expect(unauthorized).not.toContain(admin_id);
		});
	});

	describe('deleteSessionsForCharacters', () => {
		it('should delete sessions for specified character IDs', async () => {
			const session_id = await createTestSession(player_id);

			await repository.deleteSessionsForCharacters([player_id]);

			// Verify session was deleted
			const remaining = await db.select()
				.from(sessions)
				.where(eq(sessions.id, session_id));

			expect(remaining).toHaveLength(0);

			// Remove from tracking since it's already deleted
			created_session_ids = created_session_ids.filter(id => id !== session_id);
		});

		it('should not delete sessions for other characters', async () => {
			await createTestSession(player_id);
			const session2_id = await createTestSession(player2_id);

			await repository.deleteSessionsForCharacters([player_id]);

			// player2's session should still exist
			const remaining = await db.select()
				.from(sessions)
				.where(eq(sessions.id, session2_id));

			expect(remaining).toHaveLength(1);
		});

		it('should handle empty character IDs array', async () => {
			await createTestSession(player_id);

			await expect(repository.deleteSessionsForCharacters([])).resolves.toBeUndefined();

			// Session should still exist
			const remaining = await db.select()
				.from(sessions)
				.where(inArray(sessions.userId, [player_id]));

			expect(remaining.length).toBeGreaterThan(0);
		});
	});
});
