import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CharacterRepository } from '$lib/database/repositories/character_repository';

describe('CharacterRepository', () => {
	let repository: CharacterRepository;
	let created_character_ids: number[] = [];

	beforeEach(() => {
		repository = new CharacterRepository();
		created_character_ids = [];
	});

	afterEach(async () => {
		// Cleanup: remove test characters created during tests
		for (const character_id of created_character_ids) {
			try {
				await repository.deleteCharacter(character_id);
			} catch (error) {
				// Character might have already been deleted or not exist
				console.warn(`Failed to delete test character ${character_id}:`, error);
			}
		}
		created_character_ids = [];
	});

	describe('createCharacter', () => {
		it('should create a new character with valid data', async () => {
			const character_data = {
				email: `test-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `TestCharacter-${Date.now()}`
			};

			const character_id = await repository.createCharacter(character_data);
			created_character_ids.push(character_id);

			expect(character_id).toBeTypeOf('number');
			expect(character_id).toBeGreaterThan(0);
		});

		it('should create character with correct initial stats', async () => {
			const character_data = {
				email: `test-stats-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `TestStatsChar-${Date.now()}`
			};

			const character_id = await repository.createCharacter(character_data);
			created_character_ids.push(character_id);

			const character = await repository.getPrivateCharacterById(character_id);

			expect(character).toBeTruthy();
			expect(character?.name).toBe(character_data.name);
			expect(character?.email).toBe(character_data.email);
			// Characters are created with 'umano' race by default, which has initial stats of 5/5/5/5/5/5/0
			expect(character?.skills_set).toEqual({
				strength: { value: 5, bonus: 0, total: 5 },
				dexterity: { value: 5, bonus: 0, total: 5 },
				constitution: { value: 5, bonus: 0, total: 5 },
				intelligence: { value: 5, bonus: 0, total: 5 },
				temperament: { value: 5, bonus: 0, total: 5 },
				charisma: { value: 5, bonus: 0, total: 5 },
				spark: { value: 0, bonus: 0, total: 0 }
			});
		});

		it('should throw error when email already exists', async () => {
			const character_data = {
				email: `duplicate-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `FirstChar-${Date.now()}`
			};

			// Create first character
			const first_id = await repository.createCharacter(character_data);
			created_character_ids.push(first_id);

			// Try to create second character with same email
			const duplicate_data = {
				...character_data,
				name: `SecondChar-${Date.now()}`
			};

			await expect(repository.createCharacter(duplicate_data))
				.rejects
				.toThrow('Email already exists');
		});

		it('should throw error when character name already exists', async () => {
			const name = `DuplicateName-${Date.now()}`;
			const character_data = {
				email: `first-${Date.now()}@example.com`,
				password: 'testpassword123',
				name
			};

			// Create first character
			const first_id = await repository.createCharacter(character_data);
			created_character_ids.push(first_id);

			// Try to create second character with same name
			const duplicate_data = {
				...character_data,
				email: `second-${Date.now()}@example.com`
			};

			await expect(repository.createCharacter(duplicate_data))
				.rejects
				.toThrow('Character name already exists');
		});

		it('should set correct default values', async () => {
			const character_data = {
				email: `defaults-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `DefaultsChar-${Date.now()}`
			};

			const character_id = await repository.createCharacter(character_data);
			created_character_ids.push(character_id);

			const character = await repository.getPrivateCharacterById(character_id);

			expect(character?.role).toBe('player');
			expect(character?.networth).toBe('borghese');
			expect(character?.race).toBe('umano');
			expect(character?.status).toBe('draft');
			expect(character?.experience).toBe(0);
		});
	});

	describe('deleteCharacter', () => {
		it('should delete an existing character', async () => {
			const character_data = {
				email: `delete-test-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `DeleteTestChar-${Date.now()}`
			};

			const character_id = await repository.createCharacter(character_data);

			// Verify character exists
			const character_before = await repository.getPrivateCharacterById(character_id);
			expect(character_before).toBeTruthy();

			// Delete character
			await repository.deleteCharacter(character_id);

			// Verify character no longer exists
			const character_after = await repository.getPrivateCharacterById(character_id);
			expect(character_after).toBeNull();
		});

		it('should throw error when trying to delete non-existing character', async () => {
			const non_existing_id = 999999;

			await expect(repository.deleteCharacter(non_existing_id))
				.rejects
				.toThrow('Character not found');
		});
	});

	describe('getCharactersPaginated - Italian search', () => {
		beforeEach(async () => {
			// Create test characters with different roles, statuses, and races
			const vampire_player = {
				email: `vampire-player-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `VampirePlayer-${Date.now()}`
			};
			const vampire_id = await repository.createCharacter(vampire_player);
			created_character_ids.push(vampire_id);
			// Update to vampire race and player role (already default)
			await repository.updateCharacter(vampire_id, { race: 'vampiro' });

			const admin_char = {
				email: `admin-char-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `AdminChar-${Date.now()}`
			};
			const admin_id = await repository.createCharacter(admin_char);
			created_character_ids.push(admin_id);
			// Update to admin role
			await repository.updateCharacter(admin_id, { role: 'admin' });

			const approved_char = {
				email: `approved-char-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `ApprovedChar-${Date.now()}`
			};
			const approved_id = await repository.createCharacter(approved_char);
			created_character_ids.push(approved_id);
			// Update status to approved
			await repository.updateCharacter(approved_id, { status: 'approved' });
		});

		it('should find characters by Italian race name "vampiro"', async () => {
			const result = await repository.getCharactersPaginated({
				search: 'vampiro',
				private: true,
				limit: 20,
				offset: 0
			});

			expect(result.characters.length).toBeGreaterThanOrEqual(1);
			const has_vampire = result.characters.some(char => char.race === 'vampiro');
			expect(has_vampire).toBe(true);
		});

		it('should find characters by Italian role name "giocatore"', async () => {
			const result = await repository.getCharactersPaginated({
				search: 'giocatore',
				private: true,
				limit: 20,
				offset: 0
			});

			expect(result.characters.length).toBeGreaterThanOrEqual(1);
			const has_player = result.characters.some(char => char.role === 'player');
			expect(has_player).toBe(true);
		});

		it('should find characters by Italian role name "amministratore"', async () => {
			const result = await repository.getCharactersPaginated({
				search: 'amministratore',
				private: true,
				limit: 20,
				offset: 0
			});

			expect(result.characters.length).toBeGreaterThanOrEqual(1);
			const has_admin = result.characters.some(char => char.role === 'admin');
			expect(has_admin).toBe(true);
		});

		it('should find characters by Italian status name "bozza"', async () => {
			const result = await repository.getCharactersPaginated({
				search: 'bozza',
				private: true,
				limit: 20,
				offset: 0
			});

			expect(result.characters.length).toBeGreaterThanOrEqual(1);
			const has_draft = result.characters.some(char => char.status === 'draft');
			expect(has_draft).toBe(true);
		});

		it('should find characters by Italian status name "approvato"', async () => {
			const result = await repository.getCharactersPaginated({
				search: 'approvato',
				private: true,
				limit: 20,
				offset: 0
			});

			expect(result.characters.length).toBeGreaterThanOrEqual(1);
			const has_approved = result.characters.some(char => char.status === 'approved');
			expect(has_approved).toBe(true);
		});

		it('should be case-insensitive for Italian searches', async () => {
			const result_lower = await repository.getCharactersPaginated({
				search: 'vampiro',
				private: true,
				limit: 20,
				offset: 0
			});

			const result_upper = await repository.getCharactersPaginated({
				search: 'VAMPIRO',
				private: true,
				limit: 20,
				offset: 0
			});

			const result_mixed = await repository.getCharactersPaginated({
				search: 'Vampiro',
				private: true,
				limit: 20,
				offset: 0
			});

			expect(result_lower.characters.length).toBeGreaterThanOrEqual(1);
			expect(result_upper.characters.length).toBe(result_lower.characters.length);
			expect(result_mixed.characters.length).toBe(result_lower.characters.length);
		});

		it('should still find characters by name', async () => {
			const result = await repository.getCharactersPaginated({
				search: 'VampirePlayer',
				private: true,
				limit: 20,
				offset: 0
			});

			expect(result.characters.length).toBeGreaterThanOrEqual(1);
			const has_vampire_player = result.characters.some(char => char.name.includes('VampirePlayer'));
			expect(has_vampire_player).toBe(true);
		});

		it('should support partial matches on Italian translations', async () => {
			const result = await repository.getCharactersPaginated({
				search: 'gioca', // partial match for "giocatore"
				private: true,
				limit: 20,
				offset: 0
			});

			expect(result.characters.length).toBeGreaterThanOrEqual(1);
			const has_player = result.characters.some(char => char.role === 'player');
			expect(has_player).toBe(true);
		});
	});

	describe('soft delete - deleted characters are excluded from queries', () => {
		let deleted_character_id: number;
		let deleted_character_name: string;

		beforeEach(async () => {
			deleted_character_name = `SoftDeleteTest-${Date.now()}`;
			const character_data = {
				email: `soft-delete-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: deleted_character_name
			};

			deleted_character_id = await repository.createCharacter(character_data);
			created_character_ids.push(deleted_character_id);

			// Soft delete by setting status to 'deleted'
			await repository.updateCharacter(deleted_character_id, { status: 'deleted' });
		});

		it('should not return deleted character from getPrivateCharacterById', async () => {
			const character = await repository.getPrivateCharacterById(deleted_character_id);
			expect(character).toBeNull();
		});

		it('should not return deleted character from getPublicCharacterById', async () => {
			const character = await repository.getPublicCharacterById(deleted_character_id);
			expect(character).toBeNull();
		});

		it('should not include deleted characters in getCharacters', async () => {
			const result = await repository.getCharacters({ private: true });
			const has_deleted = (result as Array<{ id: number }>).some(
				(char) => char.id === deleted_character_id
			);
			expect(has_deleted).toBe(false);
		});

		it('should not include deleted characters in getCharactersPaginated', async () => {
			const result = await repository.getCharactersPaginated({
				search: deleted_character_name,
				private: true,
				limit: 20,
				offset: 0
			});
			const has_deleted = result.characters.some(
				(char) => char.id === deleted_character_id
			);
			expect(has_deleted).toBe(false);
		});

		it('should not count deleted characters in countCharacters', async () => {
			// Create a non-deleted character to compare
			const active_name = `ActiveChar-${Date.now()}`;
			const active_data = {
				email: `active-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: active_name
			};
			const active_id = await repository.createCharacter(active_data);
			created_character_ids.push(active_id);

			const count = await repository.countCharacters();
			// The deleted character should not be in the count
			// We verify indirectly: search for the deleted name should return 0
			const deleted_count = await repository.countCharacters(undefined, undefined, deleted_character_name);
			expect(deleted_count).toBe(0);
		});

		it('should not return deleted character from getCharacterByName', async () => {
			const character = await repository.getCharacterByName(deleted_character_name);
			expect(character).toBeNull();
		});

		it('should still return deleted character from getCharacterForAuth', async () => {
			// getCharacterForAuth should NOT filter deleted - the login endpoint handles this
			const email = `soft-delete-auth-${Date.now()}@example.com`;
			const char_data = {
				email,
				password: 'testpassword123',
				name: `SoftDeleteAuth-${Date.now()}`
			};
			const char_id = await repository.createCharacter(char_data);
			created_character_ids.push(char_id);
			await repository.updateCharacter(char_id, { status: 'deleted' });

			const auth_data = await repository.getCharacterForAuth(email);
			expect(auth_data).not.toBeNull();
			expect(auth_data?.status).toBe('deleted');
		});
	});
});