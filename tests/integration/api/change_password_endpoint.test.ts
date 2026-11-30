import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CharacterRepository } from '$lib/database';
import { database_connection } from '$lib/database/connection';

/**
 * Integration tests for password change functionality
 * Tests the complete flow including repository operations
 */
describe('Password Change Integration', () => {
	let character_repo: CharacterRepository;
	let test_character_id: number;
	let test_email: string;
	const original_password = 'original_password_123';

	beforeEach(async () => {
		character_repo = new CharacterRepository();
		test_email = `password_change_test_${Date.now()}@test.com`;

		test_character_id = await character_repo.createCharacter({
			name: `password_change_test_${Date.now()}`,
			email: test_email,
			password: original_password,
		});
	});

	afterEach(async () => {
		// Cleanup - CASCADE will handle sessions automatically
		if (test_character_id) {
			try {
				await character_repo.deleteCharacter(test_character_id);
			} catch (error) {
				console.error(`Failed to delete test character ${test_character_id}:`, error);
			}
		}
	});

	describe('Complete password change flow', () => {
		it('should verify current password, update to new password, and verify new password works', async () => {
			const new_password = 'new_secure_password_456';

			const is_current_valid = await character_repo.verifyPassword(test_character_id, original_password);
			expect(is_current_valid).toBe(true);

			await character_repo.updatePassword(test_character_id, new_password);

			const is_new_valid = await character_repo.verifyPassword(test_character_id, new_password);
			expect(is_new_valid).toBe(true);

			const is_old_still_valid = await character_repo.verifyPassword(test_character_id, original_password);
			expect(is_old_still_valid).toBe(false);
		});

		it('should allow login with new password after change', async () => {
			const new_password = 'another_new_password_789';

			await character_repo.updatePassword(test_character_id, new_password);

			const user = await character_repo.getCharacterForAuth(test_email);
			expect(user).toBeDefined();

			const bcrypt = await import('bcrypt');
			const can_login = await bcrypt.compare(new_password, user!.password);
			expect(can_login).toBe(true);
		});

		it('should reject login with old password after change', async () => {
			const new_password = 'yet_another_password_abc';

			await character_repo.updatePassword(test_character_id, new_password);

			const user = await character_repo.getCharacterForAuth(test_email);
			expect(user).toBeDefined();

			const bcrypt = await import('bcrypt');
			const can_login_with_old = await bcrypt.compare(original_password, user!.password);
			expect(can_login_with_old).toBe(false);
		});
	});

	describe('Session management during password change', () => {
		it('should preserve current session and invalidate others', async () => {
			const db = database_connection.getDB();
			const { sessions } = await import('$lib/database/schema');

			const current_session_id = `current_session_${Date.now()}`;
			const other_session_1_id = `other_session_1_${Date.now()}`;
			const other_session_2_id = `other_session_2_${Date.now()}`;

			await db.insert(sessions).values([
				{ id: current_session_id, userId: test_character_id, expiresAt: new Date(Date.now() + 86400000) },
				{ id: other_session_1_id, userId: test_character_id, expiresAt: new Date(Date.now() + 86400000) },
				{ id: other_session_2_id, userId: test_character_id, expiresAt: new Date(Date.now() + 86400000) }
			]);

			const is_valid = await character_repo.verifyPassword(test_character_id, original_password);
			expect(is_valid).toBe(true);

			await character_repo.updatePassword(test_character_id, 'new_password');

			const sessions_invalidated = await character_repo.invalidateOtherSessions(test_character_id, current_session_id);

			expect(sessions_invalidated).toBe(2);

			const remaining_sessions = await db.query.sessions.findMany({
				where: (sessions, { eq }) => eq(sessions.userId, test_character_id)
			});

			expect(remaining_sessions).toHaveLength(1);
			expect(remaining_sessions[0].id).toBe(current_session_id);
		});

		it('should return correct count of invalidated sessions', async () => {
			const db = database_connection.getDB();
			const { sessions } = await import('$lib/database/schema');

			const session_keep_id = `session_keep_${Date.now()}`;
			const session_delete_1_id = `session_delete_1_${Date.now()}`;
			const session_delete_2_id = `session_delete_2_${Date.now()}`;
			const session_delete_3_id = `session_delete_3_${Date.now()}`;

			await db.insert(sessions).values([
				{ id: session_keep_id, userId: test_character_id, expiresAt: new Date(Date.now() + 86400000) },
				{ id: session_delete_1_id, userId: test_character_id, expiresAt: new Date(Date.now() + 86400000) },
				{ id: session_delete_2_id, userId: test_character_id, expiresAt: new Date(Date.now() + 86400000) },
				{ id: session_delete_3_id, userId: test_character_id, expiresAt: new Date(Date.now() + 86400000) }
			]);

			const count = await character_repo.invalidateOtherSessions(test_character_id, session_keep_id);

			expect(count).toBe(3);
		});
	});

	describe('Edge cases', () => {
		it('should handle password change with Unicode characters', async () => {
			const unicode_password = 'password_with_émoji_🔒_accenté';

			await character_repo.updatePassword(test_character_id, unicode_password);

			const is_valid = await character_repo.verifyPassword(test_character_id, unicode_password);
			expect(is_valid).toBe(true);
		});

		it('should handle very long passwords', async () => {
			const long_password = 'a'.repeat(100);

			await character_repo.updatePassword(test_character_id, long_password);

			const is_valid = await character_repo.verifyPassword(test_character_id, long_password);
			expect(is_valid).toBe(true);
		});

		it('should handle password change when no other sessions exist', async () => {
			const db = database_connection.getDB();
			const { sessions } = await import('$lib/database/schema');

			const only_session_id = `only_session_${Date.now()}`;

			await db.insert(sessions).values([
				{ id: only_session_id, userId: test_character_id, expiresAt: new Date(Date.now() + 86400000) }
			]);

			await character_repo.updatePassword(test_character_id, 'new_password');

			const count = await character_repo.invalidateOtherSessions(test_character_id, only_session_id);

			expect(count).toBe(0);

			const remaining_sessions = await db.query.sessions.findMany({
				where: (sessions, { eq }) => eq(sessions.userId, test_character_id)
			});

			expect(remaining_sessions).toHaveLength(1);
		});
	});

	describe('Validation scenarios', () => {
		it('should reject incorrect current password', async () => {
			const is_valid = await character_repo.verifyPassword(test_character_id, 'wrong_password');
			expect(is_valid).toBe(false);
		});

		it('should allow password change to same length as original', async () => {
			const same_length_password = 'a'.repeat(original_password.length);

			await character_repo.updatePassword(test_character_id, same_length_password);

			const is_valid = await character_repo.verifyPassword(test_character_id, same_length_password);
			expect(is_valid).toBe(true);
		});

		it('should handle multiple password changes in sequence', async () => {
			const password_1 = 'password_one';
			const password_2 = 'password_two';
			const password_3 = 'password_three';

			await character_repo.updatePassword(test_character_id, password_1);
			expect(await character_repo.verifyPassword(test_character_id, password_1)).toBe(true);

			await character_repo.updatePassword(test_character_id, password_2);
			expect(await character_repo.verifyPassword(test_character_id, password_2)).toBe(true);
			expect(await character_repo.verifyPassword(test_character_id, password_1)).toBe(false);

			await character_repo.updatePassword(test_character_id, password_3);
			expect(await character_repo.verifyPassword(test_character_id, password_3)).toBe(true);
			expect(await character_repo.verifyPassword(test_character_id, password_2)).toBe(false);
		});
	});
});
