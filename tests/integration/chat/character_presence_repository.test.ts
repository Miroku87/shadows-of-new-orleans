import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CharacterPresenceRepository } from '$lib/database/repositories/character_presence_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { LOCATION_TYPE } from '$lib/types/locations';

describe('CharacterPresenceRepository', () => {
	let presence_repository: CharacterPresenceRepository;
	let location_repository: LocationRepository;
	let character_repository: CharacterRepository;
	let test_location_id: number;
	let test_character_id: number;
	let created_location_ids: number[] = [];
	let created_character_ids: number[] = [];

	beforeEach(async () => {
		presence_repository = new CharacterPresenceRepository();
		location_repository = new LocationRepository();
		character_repository = new CharacterRepository();
		created_location_ids = [];
		created_character_ids = [];

		// Create test location
		const location = await location_repository.create({
			handle: `test-presence-location-${Date.now()}`,
			name: `Test Presence Location ${Date.now()}`,
			description: 'Location for presence tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location_id = location!.id;

		// Create test character
		test_character_id = await character_repository.createCharacter({
			email: `test-presence-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestPresenceUser-${Date.now()}`
		});
	});

	afterEach(async () => {
		// Cleanup - CASCADE will handle presence/messages automatically
		try {
			// Cleanup additional characters first (CASCADE handles presence)
			for (const character_id of created_character_ids) {
				try {
					await character_repository.deleteCharacter(character_id);
				} catch (error) {
					console.error(`Failed to delete character ${character_id}:`, error);
				}
			}

			// Cleanup main test character
			if (test_character_id) {
				try {
					await character_repository.deleteCharacter(test_character_id);
				} catch (error) {
					console.error(`Failed to delete main character:`, error);
				}
			}

			// Cleanup additional locations (CASCADE handles remaining data)
			for (const location_id of created_location_ids) {
				try {
					await location_repository.delete(location_id);
				} catch (error) {
					console.error(`Failed to delete location ${location_id}:`, error);
				}
			}

			// Cleanup main test location
			if (test_location_id) {
				try {
					await location_repository.delete(test_location_id);
				} catch (error) {
					console.error(`Failed to delete main location:`, error);
				}
			}
		} finally {
			// Reset arrays even if cleanup fails
			created_location_ids = [];
			created_character_ids = [];
		}
	});

	describe('upsert', () => {
		it('should create new presence record', async () => {
			const presence = await presence_repository.upsert(test_location_id, test_character_id);

			expect(presence).toBeTruthy();
			expect(presence?.character_id).toBe(test_character_id);
			expect(presence?.location_id).toBe(test_location_id);
			expect(presence?.entered_at).toBeInstanceOf(Date);
			expect(presence?.last_activity_at).toBeInstanceOf(Date);
		});

		it('should update existing presence record', async () => {
			const first = await presence_repository.upsert(test_location_id, test_character_id);

			// Wait to ensure different timestamps
			await new Promise((resolve) => setTimeout(resolve, 1100));

			const second = await presence_repository.upsert(test_location_id, test_character_id);

			expect(second?.id).toBe(first?.id);
			expect(second?.last_activity_at.getTime()).toBeGreaterThan(first!.last_activity_at.getTime());
		});
	});

	describe('findByLocation', () => {
		it('should find all characters present in a location', async () => {
			// Create presence for test character
			await presence_repository.upsert(test_location_id, test_character_id);

			// Create another character and presence
			const second_char_id = await character_repository.createCharacter({
				email: `second-presence-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `SecondPresenceUser-${Date.now()}`
			});
			created_character_ids.push(second_char_id);

			await presence_repository.upsert(test_location_id, second_char_id);

			const presences = await presence_repository.findByLocation(test_location_id);

			expect(presences.length).toBeGreaterThanOrEqual(2);
			expect(presences.some((p) => p.character_id === test_character_id)).toBe(true);
			expect(presences.some((p) => p.character_id === second_char_id)).toBe(true);
		});

		it('should return empty array for location with no presences', async () => {
			// Create new location without any presences
			const empty_location = await location_repository.create({
				handle: `empty-location-${Date.now()}`,
				name: `Empty Location ${Date.now()}`,
				description: 'No one here',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			});
			created_location_ids.push(empty_location!.id);

			const presences = await presence_repository.findByLocation(empty_location!.id);

			expect(presences).toEqual([]);
		});
	});

	describe('findByCharacterAndLocation', () => {
		it('should find character presence by character_id and location_id', async () => {
			await presence_repository.upsert(test_location_id, test_character_id);

			const found = await presence_repository.findByCharacterAndLocation(test_character_id, test_location_id);

			expect(found).toBeTruthy();
			expect(found?.character_id).toBe(test_character_id);
			expect(found?.location_id).toBe(test_location_id);
		});

		it('should return null if character not present in location', async () => {
			const found = await presence_repository.findByCharacterAndLocation(test_character_id, test_location_id);
			expect(found).toBeNull();
		});
	});

	describe('updateActivity', () => {
		it('should update last_activity_at timestamp', async () => {
			const presence = await presence_repository.upsert(test_location_id, test_character_id);
			const initial_activity = presence!.last_activity_at;

			// Wait to ensure different timestamp
			await new Promise((resolve) => setTimeout(resolve, 1100));

			await presence_repository.updateActivity(test_character_id, test_location_id);

			const updated = await presence_repository.findByCharacterAndLocation(test_character_id, test_location_id);
			expect(updated?.last_activity_at.getTime()).toBeGreaterThan(initial_activity.getTime());
		});
	});

	describe('remove', () => {
		it('should remove presence record', async () => {
			await presence_repository.upsert(test_location_id, test_character_id);

			await presence_repository.remove(test_location_id, test_character_id);

			const found = await presence_repository.findByCharacterAndLocation(test_character_id, test_location_id);
			expect(found).toBeNull();
		});

		it('should not throw when removing non-existent presence', async () => {
			await expect(presence_repository.remove(test_location_id, 999999)).resolves.not.toThrow();
		});
	});

	describe('removeInactive', () => {
		it('should remove presences inactive for specified minutes', async () => {
			// Create a presence
			await presence_repository.upsert(test_location_id, test_character_id);

			// Remove presences inactive for 0 minutes in this location only
			await presence_repository.removeInactive(0, test_location_id);

			// Verify presence was removed
			const found = await presence_repository.findByCharacterAndLocation(
				test_character_id,
				test_location_id
			);
			expect(found).toBeNull();
		});

		it('should not remove recent presences', async () => {
			// Create a presence
			await presence_repository.upsert(test_location_id, test_character_id);

			// Remove presences inactive for 1440 minutes (24 hours) - should not affect recent presence
			await presence_repository.removeInactive(1440, test_location_id);

			// Verify presence still exists
			const found = await presence_repository.findByCharacterAndLocation(
				test_character_id,
				test_location_id
			);
			expect(found).toBeTruthy();
		});
	});

	describe('removeAllForCharacter', () => {
		it('should remove all presences for a character', async () => {
			// Create presences in multiple locations
			await presence_repository.upsert(test_location_id, test_character_id);

			const second_location = await location_repository.create({
				handle: `second-location-${Date.now()}`,
				name: `Second Location ${Date.now()}`,
				description: 'Another location',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			});
			created_location_ids.push(second_location!.id);
			await presence_repository.upsert(second_location!.id, test_character_id);

			// Remove all presences for character
			await presence_repository.removeAllForCharacter(test_character_id);

			// Verify both presences were removed
			const found_1 = await presence_repository.findByCharacterAndLocation(test_character_id, test_location_id);
			const found_2 = await presence_repository.findByCharacterAndLocation(test_character_id, second_location!.id);

			expect(found_1).toBeNull();
			expect(found_2).toBeNull();
		});
	});

	describe('is_active_participant flag', () => {
		it('should default to true when creating a record without an explicit flag', async () => {
			await presence_repository.upsert(test_location_id, test_character_id, 'conn-1');

			const presence = await presence_repository.findByCharacterAndLocation(
				test_character_id,
				test_location_id
			);
			expect(presence?.is_active_participant).toBe(true);
		});

		it('should persist is_active_participant=false when explicitly set', async () => {
			await presence_repository.upsert(test_location_id, test_character_id, 'conn-1', false);

			const presence = await presence_repository.findByCharacterAndLocation(
				test_character_id,
				test_location_id
			);
			expect(presence?.is_active_participant).toBe(false);
		});

		it('should preserve the existing flag when upserting without passing it', async () => {
			// Promote to active participant
			await presence_repository.upsert(test_location_id, test_character_id, 'conn-1', true);

			// Reconnect (new connection id) without passing the flag: it must stay true
			await presence_repository.upsert(test_location_id, test_character_id, 'conn-2');

			const presence = await presence_repository.findByCharacterAndLocation(
				test_character_id,
				test_location_id
			);
			expect(presence?.is_active_participant).toBe(true);
		});

		it('should expose the flag through findByLocation and findAllByCharacter', async () => {
			await presence_repository.upsert(test_location_id, test_character_id, 'conn-1', true);

			const by_location = await presence_repository.findByLocation(test_location_id);
			const entry = by_location.find((p) => p.character_id === test_character_id);
			expect(entry?.is_active_participant).toBe(true);

			const all = await presence_repository.findAllByCharacter(test_character_id);
			const all_entry = all.find((p) => p.location_id === test_location_id);
			expect(all_entry?.is_active_participant).toBe(true);
		});
	});
});
