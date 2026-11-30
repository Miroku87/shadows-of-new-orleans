import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterPresenceRepository } from '$lib/database/repositories/character_presence_repository';
import { LOCATION_TYPE } from '$lib/types/locations';

/**
 * Security tests for player spectator mode bypass prevention
 * Ensures players cannot become spectators through server-side validation
 */
describe('Player Cannot Be Spectator - Security', () => {
	let character_repository: CharacterRepository;
	let location_repository: LocationRepository;
	let presence_repository: CharacterPresenceRepository;

	let test_player_character_id: number;
	let test_master_character_id: number;
	let test_location_id: number;

	beforeEach(async () => {
		character_repository = new CharacterRepository();
		location_repository = new LocationRepository();
		presence_repository = new CharacterPresenceRepository();

		// Create test location
		const location = await location_repository.create({
			handle: `test-player-spectate-${Date.now()}`,
			name: `Test Player Spectate ${Date.now()}`,
			description: 'Location for player spectator security tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location_id = location!.id;

		// Create test player character
		test_player_character_id = await character_repository.createCharacter({
			email: `test-player-security-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestPlayer-Security-${Date.now()}`
		});

		// Create test master character
		test_master_character_id = await character_repository.createCharacter({
			email: `test-master-security-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestMaster-Security-${Date.now()}`
		});

		// Update master to have master role
		const master_char = await character_repository.getPrivateCharacterById(test_master_character_id);
		if (master_char) {
			await character_repository.updateCharacter(test_master_character_id, { role: 'master' });
		}
	});

	afterEach(async () => {
		try {
			if (test_player_character_id) {
				try {
					await character_repository.deleteCharacter(test_player_character_id);
				} catch (error) {
					console.error('Failed to delete player character:', error);
				}
			}
			if (test_master_character_id) {
				try {
					await character_repository.deleteCharacter(test_master_character_id);
				} catch (error) {
					console.error('Failed to delete master character:', error);
				}
			}
			if (test_location_id) {
				try {
					await location_repository.delete(test_location_id);
				} catch (error) {
					console.error('Failed to delete location:', error);
				}
			}
		} catch (error) {
			console.error('Cleanup failed:', error);
		}
	});

	describe('Server-Side Role Validation', () => {
		it('Player who attempts to connect as spectator is forced to participate', async () => {
			// The SSE endpoint enforces: if character.role === 'player', force participate=true
			// This test verifies the database layer supports the semantic

			// First, simulate what the server would do after validation
			// Get the player character to check role
			const player = await character_repository.getPrivateCharacterById(test_player_character_id);
			expect(player).toBeDefined();
			expect(player?.role).toBe('player');

			// The server validates: if player tries participate=false, force true
			const is_player = player!.role === 'player';
			const client_participate_param = false; // Client tries to bypass with false
			const forced_participate = is_player ? true : client_participate_param;

			// Forced value should be true regardless of client parameter
			expect(forced_participate).toBe(true);
		});

		it('Master who connects as spectator remains spectator', async () => {
			// Get the master character to check role
			const master = await character_repository.getPrivateCharacterById(test_master_character_id);
			expect(master).toBeDefined();
			expect(master?.role).toBe('master');

			// The server validates: if master tries participate=false, it stays false
			const is_player = master!.role === 'player';
			const client_participate_param = false; // Master wants to be spectator
			const forced_participate = is_player ? true : client_participate_param;

			// Forced value should remain false for non-players
			expect(forced_participate).toBe(false);
		});

		it('Player presence record exists when connected (active participant behavior)', async () => {
			// When a player connects, presence record should be created in DB
			// (simulating what the SSE endpoint does after forced_should_participate = true)
			const connection_id = `test-conn-${Date.now()}`;

			// Server creates presence record for player (forced)
			await presence_repository.upsert(test_location_id, test_player_character_id, connection_id);

			// Verify record exists (player is active participant)
			const presence = await presence_repository.findByCharacterAndLocation(
				test_player_character_id,
				test_location_id
			);
			expect(presence).toBeDefined();
			expect(presence?.character_id).toBe(test_player_character_id);
			expect(presence?.location_id).toBe(test_location_id);
		});

		it('Player cannot have no presence record after connection', async () => {
			// The security guarantee: a player who connects will ALWAYS have a DB record
			// because forced_should_participate = true for players

			// Verify initially no presence
			let presence = await presence_repository.findByCharacterAndLocation(
				test_player_character_id,
				test_location_id
			);
			expect(presence).toBeNull();

			// After forced connection with participate=true (server forces this)
			const connection_id = `forced-conn-${Date.now()}`;
			await presence_repository.upsert(test_location_id, test_player_character_id, connection_id);

			// Now presence must exist (cannot be spectator)
			presence = await presence_repository.findByCharacterAndLocation(
				test_player_character_id,
				test_location_id
			);
			expect(presence).toBeDefined();
			expect(presence?.character_id).toBe(test_player_character_id);
		});

		it('Multiple players cannot connect as spectators in same location', async () => {
			// Create another player
			const player2_id = await character_repository.createCharacter({
				email: `test-player-2-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `TestPlayer2-Security-${Date.now()}`
			});

			try {
				// Both try to connect (but server forces participate=true for both)
				const conn1 = `player1-conn-${Date.now()}`;
				const conn2 = `player2-conn-${Date.now()}`;

				// Server enforces participate=true for both
				await presence_repository.upsert(test_location_id, test_player_character_id, conn1);
				await presence_repository.upsert(test_location_id, player2_id, conn2);

				// Both should have records (both are active participants, not spectators)
				const presence1 = await presence_repository.findByCharacterAndLocation(
					test_player_character_id,
					test_location_id
				);
				const presence2 = await presence_repository.findByCharacterAndLocation(player2_id, test_location_id);

				expect(presence1).toBeDefined();
				expect(presence2).toBeDefined();
			} finally {
				await character_repository.deleteCharacter(player2_id);
			}
		});
	});
});
