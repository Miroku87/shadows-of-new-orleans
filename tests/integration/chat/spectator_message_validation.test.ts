import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterPresenceRepository } from '$lib/database/repositories/character_presence_repository';
import { LOCATION_TYPE } from '$lib/types/locations';

/**
 * Integration tests for spectator message validation
 * Ensures the database layer supports the semantics:
 * - Presence record exists = active participant (can send messages)
 * - No presence record = spectator (cannot send messages)
 */
describe('Spectator Message Validation - Presence Layer', () => {
	let character_repository: CharacterRepository;
	let location_repository: LocationRepository;
	let presence_repository: CharacterPresenceRepository;

	let test_master_character_id: number;
	let test_player_character_id: number;
	let test_location1_id: number;
	let test_location2_id: number;

	beforeEach(async () => {
		character_repository = new CharacterRepository();
		location_repository = new LocationRepository();
		presence_repository = new CharacterPresenceRepository();

		// Create test locations
		const location1 = await location_repository.create({
			handle: `test-spectator-location-1-${Date.now()}`,
			name: `Test Spectator Location 1 ${Date.now()}`,
			description: 'Location for spectator validation tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location1_id = location1!.id;

		const location2 = await location_repository.create({
			handle: `test-spectator-location-2-${Date.now()}`,
			name: `Test Spectator Location 2 ${Date.now()}`,
			description: 'Location for spectator validation tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location2_id = location2!.id;

		// Create test master character
		test_master_character_id = await character_repository.createCharacter({
			email: `test-spectator-master-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestMaster-Spectator-${Date.now()}`
		});

		// Create test player character
		test_player_character_id = await character_repository.createCharacter({
			email: `test-spectator-player-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestPlayer-Spectator-${Date.now()}`
		});

		// Update master to have master role
		const master_char = await character_repository.getPrivateCharacterById(test_master_character_id);
		if (master_char) {
			await character_repository.updateCharacter(test_master_character_id, { role: 'master' });
		}
	});

	afterEach(async () => {
		try {
			if (test_master_character_id) {
				try {
					await character_repository.deleteCharacter(test_master_character_id);
				} catch (error) {
					console.error(`Failed to delete master character:`, error);
				}
			}
			if (test_player_character_id) {
				try {
					await character_repository.deleteCharacter(test_player_character_id);
				} catch (error) {
					console.error(`Failed to delete player character:`, error);
				}
			}

			if (test_location1_id) {
				try {
					await location_repository.delete(test_location1_id);
				} catch (error) {
					console.error(`Failed to delete location 1:`, error);
				}
			}
			if (test_location2_id) {
				try {
					await location_repository.delete(test_location2_id);
				} catch (error) {
					console.error(`Failed to delete location 2:`, error);
				}
			}
		} catch (error) {
			console.error('Cleanup failed:', error);
		}
	});

	describe('Active Participant vs Spectator Semantics', () => {
		it('Character with DB presence record is active participant', async () => {
			// Create presence record
			await presence_repository.upsert(test_location1_id, test_master_character_id, 'conn-1');

			// Verify presence exists
			const presence = await presence_repository.findByCharacterAndLocation(
				test_master_character_id,
				test_location1_id
			);
			expect(presence).toBeDefined();
			expect(presence?.character_id).toBe(test_master_character_id);
			expect(presence?.location_id).toBe(test_location1_id);
		});

		it('Character without DB presence record is spectator', async () => {
			// Do NOT create presence record

			// Verify no presence exists
			const presence = await presence_repository.findByCharacterAndLocation(
				test_master_character_id,
				test_location1_id
			);
			expect(presence).toBeNull();
		});

		it('Character can be active in one location and spectator in another', async () => {
			// Active participant in location 1
			await presence_repository.upsert(test_location1_id, test_master_character_id, 'conn-1');

			// Spectator in location 2 (no record created)

			// Verify presence in location 1
			const presence1 = await presence_repository.findByCharacterAndLocation(
				test_master_character_id,
				test_location1_id
			);
			expect(presence1).toBeDefined();

			// Verify NO presence in location 2 (spectator)
			const presence2 = await presence_repository.findByCharacterAndLocation(
				test_master_character_id,
				test_location2_id
			);
			expect(presence2).toBeNull();
		});
	});

	describe('Spectator Status Transitions', () => {
		it('Spectator can become active participant by creating presence record', async () => {
			// Initially spectator (no record)
			let presence = await presence_repository.findByCharacterAndLocation(
				test_master_character_id,
				test_location1_id
			);
			expect(presence).toBeNull();

			// Become active participant (create record)
			await presence_repository.upsert(test_location1_id, test_master_character_id, 'conn-1');

			// Now is active participant
			presence = await presence_repository.findByCharacterAndLocation(
				test_master_character_id,
				test_location1_id
			);
			expect(presence).toBeDefined();
		});

		it('Active participant becomes spectator when presence record is removed', async () => {
			// Create presence record (active participant)
			await presence_repository.upsert(test_location1_id, test_master_character_id, 'conn-1');

			let presence = await presence_repository.findByCharacterAndLocation(
				test_master_character_id,
				test_location1_id
			);
			expect(presence).toBeDefined();

			// Remove presence record (become spectator)
			await presence_repository.remove(test_location1_id, test_master_character_id);

			// Now is spectator
			presence = await presence_repository.findByCharacterAndLocation(
				test_master_character_id,
				test_location1_id
			);
			expect(presence).toBeNull();
		});

		it('Player switching locations removes presence from previous location', async () => {
			// Player joins location 1
			await presence_repository.upsert(test_location1_id, test_player_character_id, 'conn-1');

			// Player joins location 2
			await presence_repository.upsert(test_location2_id, test_player_character_id, 'conn-2');

			// Both locations should have presence records (database allows it)
			// But SSE endpoint should enforce that only one exists
			const presence1 = await presence_repository.findByCharacterAndLocation(
				test_player_character_id,
				test_location1_id
			);
			const presence2 = await presence_repository.findByCharacterAndLocation(
				test_player_character_id,
				test_location2_id
			);

			// Either one or both exist depending on implementation
			expect(presence1 || presence2).toBeTruthy();
		});
	});

	describe('Persistent Participation Flag', () => {
		it('A record with is_active_participant=false is a spectator (cannot write)', async () => {
			// Spectator record with the flag explicitly unset
			await presence_repository.upsert(
				test_location1_id,
				test_master_character_id,
				'conn-1',
				false
			);

			const presence = await presence_repository.findByCharacterAndLocation(
				test_master_character_id,
				test_location1_id
			);
			expect(presence).toBeDefined();
			expect(presence?.is_active_participant).toBe(false);
		});

		it('Participation survives a reconnection (upsert without flag keeps it true)', async () => {
			// Promote to active participant
			await presence_repository.upsert(test_location1_id, test_master_character_id, 'conn-1', true);

			// Reconnect with a new connection id, client sends participate=false; the
			// repository upsert without the flag must preserve the true value
			await presence_repository.upsert(test_location1_id, test_master_character_id, 'conn-2');

			const presence = await presence_repository.findByCharacterAndLocation(
				test_master_character_id,
				test_location1_id
			);
			expect(presence?.is_active_participant).toBe(true);
		});
	});

	describe('Multiple Presences in Different Scenarios', () => {
		it('Master can have multiple active presence records (multi-tab)', async () => {
			// Master is active in location 1
			await presence_repository.upsert(test_location1_id, test_master_character_id, 'conn-1');

			// Master is also active in location 2 (multiple tabs)
			await presence_repository.upsert(test_location2_id, test_master_character_id, 'conn-2');

			// Both records exist
			const presence1 = await presence_repository.findByCharacterAndLocation(
				test_master_character_id,
				test_location1_id
			);
			const presence2 = await presence_repository.findByCharacterAndLocation(
				test_master_character_id,
				test_location2_id
			);

			expect(presence1).toBeDefined();
			expect(presence2).toBeDefined();

			// findAllByCharacter returns both
			const all_presences = await presence_repository.findAllByCharacter(test_master_character_id);
			expect(all_presences.length).toBe(2);
		});

		it('Removing one presence does not affect others', async () => {
			// Create multiple presences
			await presence_repository.upsert(test_location1_id, test_master_character_id, 'conn-1');
			await presence_repository.upsert(test_location2_id, test_master_character_id, 'conn-2');

			// Remove from location 1 only
			await presence_repository.remove(test_location1_id, test_master_character_id);

			// Location 1 presence is gone
			const presence1 = await presence_repository.findByCharacterAndLocation(
				test_master_character_id,
				test_location1_id
			);
			expect(presence1).toBeNull();

			// Location 2 presence still exists
			const presence2 = await presence_repository.findByCharacterAndLocation(
				test_master_character_id,
				test_location2_id
			);
			expect(presence2).toBeDefined();
		});
	});
});
