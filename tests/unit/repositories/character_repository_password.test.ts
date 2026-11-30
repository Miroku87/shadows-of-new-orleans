import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CharacterRepository } from '$lib/database';
import bcrypt from 'bcrypt';
import { database_connection } from '$lib/database/connection';

describe('CharacterRepository - Password Management', () => {
	let character_repo: CharacterRepository;
	let test_character_id: number;

	beforeEach(async () => {
		character_repo = new CharacterRepository();

		test_character_id = await character_repo.createCharacter({
			name: `password_test_${Date.now()}`,
			email: `password_test_${Date.now()}@test.com`,
			password: 'original_password',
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

	describe('updatePassword()', () => {
		it('should update password successfully', async () => {
			await character_repo.updatePassword(test_character_id, 'new_password_123');

			const is_valid = await character_repo.verifyPassword(test_character_id, 'new_password_123');
			expect(is_valid).toBe(true);
		});

		it('should hash password with bcrypt', async () => {
			const new_password = 'test_password_456';
			await character_repo.updatePassword(test_character_id, new_password);

			const db = database_connection.getDB();
			const character = await db.query.characters.findFirst({
				where: (characters, { eq }) => eq(characters.id, test_character_id),
				columns: { password: true }
			});

			expect(character).toBeDefined();
			expect(character!.password).not.toBe(new_password);

			const is_bcrypt_hash = await bcrypt.compare(new_password, character!.password);
			expect(is_bcrypt_hash).toBe(true);
		});

		it('should throw error if character not found', async () => {
			await expect(
				character_repo.updatePassword(999999, 'new_password')
			).rejects.toThrow('Character not found');
		});

		it('should update updated_at timestamp', async () => {
			const db = database_connection.getDB();
			const before = await db.query.characters.findFirst({
				where: (characters, { eq }) => eq(characters.id, test_character_id),
				columns: { updated_at: true }
			});

			// Wait at least 1 second to ensure timestamp difference
			await new Promise(resolve => setTimeout(resolve, 1100));

			await character_repo.updatePassword(test_character_id, 'new_password');

			const after = await db.query.characters.findFirst({
				where: (characters, { eq }) => eq(characters.id, test_character_id),
				columns: { updated_at: true }
			});

			expect(after!.updated_at.getTime()).toBeGreaterThan(before!.updated_at.getTime());
		});
	});

	describe('verifyPassword()', () => {
		it('should return true for correct password', async () => {
			const is_valid = await character_repo.verifyPassword(test_character_id, 'original_password');
			expect(is_valid).toBe(true);
		});

		it('should return false for incorrect password', async () => {
			const is_valid = await character_repo.verifyPassword(test_character_id, 'wrong_password');
			expect(is_valid).toBe(false);
		});

		it('should throw error if character not found', async () => {
			await expect(
				character_repo.verifyPassword(999999, 'any_password')
			).rejects.toThrow('Character not found');
		});
	});

	describe('invalidateOtherSessions()', () => {
		it('should delete other sessions but preserve current', async () => {
			const db = database_connection.getDB();
			const { sessions } = await import('$lib/database/schema');

			const session_1_id = `session_1_${Date.now()}`;
			const session_2_id = `session_2_${Date.now()}`;
			const session_3_id = `session_3_${Date.now()}`;

			await db.insert(sessions).values([
				{ id: session_1_id, userId: test_character_id, expiresAt: new Date(Date.now() + 86400000) },
				{ id: session_2_id, userId: test_character_id, expiresAt: new Date(Date.now() + 86400000) },
				{ id: session_3_id, userId: test_character_id, expiresAt: new Date(Date.now() + 86400000) }
			]);

			const count = await character_repo.invalidateOtherSessions(test_character_id, session_2_id);

			expect(count).toBe(2);

			const remaining_sessions = await db.query.sessions.findMany({
				where: (sessions, { eq }) => eq(sessions.userId, test_character_id)
			});

			expect(remaining_sessions).toHaveLength(1);
			expect(remaining_sessions[0].id).toBe(session_2_id);
		});

		it('should return count of invalidated sessions', async () => {
			const db = database_connection.getDB();
			const { sessions } = await import('$lib/database/schema');

			const session_a_id = `session_a_${Date.now()}`;
			const session_b_id = `session_b_${Date.now()}`;

			await db.insert(sessions).values([
				{ id: session_a_id, userId: test_character_id, expiresAt: new Date(Date.now() + 86400000) },
				{ id: session_b_id, userId: test_character_id, expiresAt: new Date(Date.now() + 86400000) }
			]);

			const count = await character_repo.invalidateOtherSessions(test_character_id, session_a_id);

			expect(count).toBe(1);
		});

		it('should handle character with no other sessions', async () => {
			const db = database_connection.getDB();
			const { sessions } = await import('$lib/database/schema');

			const only_session_id = `only_session_${Date.now()}`;

			await db.insert(sessions).values([
				{ id: only_session_id, userId: test_character_id, expiresAt: new Date(Date.now() + 86400000) }
			]);

			const count = await character_repo.invalidateOtherSessions(test_character_id, only_session_id);

			expect(count).toBe(0);

			const remaining_sessions = await db.query.sessions.findMany({
				where: (sessions, { eq }) => eq(sessions.userId, test_character_id)
			});

			expect(remaining_sessions).toHaveLength(1);
		});
	});
});
