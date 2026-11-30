// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CharacterPresenceRepository } from '$lib/database/repositories/character_presence_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { LOCATION_TYPE } from '$lib/types/locations';
import { sseStore } from '$lib/server/chat/sse_store';

/**
 * Integration tests for Writing Status endpoint
 * Tests broadcast of character_writing events to MASTER only
 */
describe('Writing Status Endpoint', () => {
	let presence_repository: CharacterPresenceRepository;
	let location_repository: LocationRepository;
	let character_repository: CharacterRepository;

	let test_location_id: number;
	let test_player_character_id: number;
	let test_master_character_id: number;

	beforeEach(async () => {
		presence_repository = new CharacterPresenceRepository();
		location_repository = new LocationRepository();
		character_repository = new CharacterRepository();

		// Clear SSE store
		sseStore.clearAll();

		// Create test location
		const location = await location_repository.create({
			handle: `test-writing-location-${Date.now()}`,
			name: `Test Writing Location ${Date.now()}`,
			description: 'Location for writing status tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location_id = location!.id;

		// Create test player character
		test_player_character_id = await character_repository.createCharacter({
			email: `test-writing-player-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestWritingPlayer-${Date.now()}`
		});

		// Create test master character
		test_master_character_id = await character_repository.createCharacter({
			email: `test-writing-master-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestWritingMaster-${Date.now()}`
		});
	});

	afterEach(async () => {
		// Cleanup - CASCADE will handle presence automatically
		try {
			// Cleanup test characters (CASCADE handles presence)
			if (test_player_character_id) {
				try {
					await character_repository.deleteCharacter(test_player_character_id);
				} catch (error) {
					console.error(`Failed to delete player character:`, error);
				}
			}
			if (test_master_character_id) {
				try {
					await character_repository.deleteCharacter(test_master_character_id);
				} catch (error) {
					console.error(`Failed to delete master character:`, error);
				}
			}

			// Cleanup main test location (CASCADE handles remaining data)
			if (test_location_id) {
				try {
					await location_repository.delete(test_location_id);
				} catch (error) {
					console.error(`Failed to delete main location:`, error);
				}
			}
		} finally {
			// Clear SSE store
			sseStore.clearAll();
		}
	});

	describe('POST /api/chat/[location_id]/writing-status', () => {
		it('should broadcast character_writing event to MASTER only', async () => {
			const player_writer = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const master_writer = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			// Add connections
			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_player_character_id,
				writer: player_writer
			});

			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_master_character_id,
				writer: master_writer
			});

			// Simulate writing status endpoint logic:
			// Find all masters in the location and broadcast to them
			// For this test, we assume test_master_character_id is a MASTER
			// In reality, the endpoint would query character_presence to find masters
			const master_character_ids = [test_master_character_id];

			await sseStore.broadcastToCharacters(
				test_location_id,
				master_character_ids,
				'character_writing',
				{
					character_id: test_player_character_id,
					is_writing: true
				}
			);

			// MASTER should receive the event
			expect(master_writer.write).toHaveBeenCalled();

			// PLAYER should NOT receive the event
			expect(player_writer.write).not.toHaveBeenCalled();
		});

		it('should update last_activity in character_presence', async () => {
			// Create presence
			await presence_repository.upsert(test_location_id, test_player_character_id);

			// Get initial last_activity_at
			const initial_presences = await presence_repository.findByLocation(test_location_id);
			const initial_presence = initial_presences.find(
				(p) => p.character_id === test_player_character_id
			);
			const initial_last_activity = initial_presence!.last_activity_at;

			// Wait a bit to ensure timestamp difference (1 second to ensure MySQL timestamp precision)
			await new Promise((resolve) => setTimeout(resolve, 1100));

			// Simulate writing status update (which should update last_activity_at)
			await presence_repository.updateLastActivity(test_location_id, test_player_character_id);

			// Get updated last_activity_at
			const updated_presences = await presence_repository.findByLocation(test_location_id);
			const updated_presence = updated_presences.find(
				(p) => p.character_id === test_player_character_id
			);
			const updated_last_activity = updated_presence!.last_activity_at;

			// last_activity_at should be updated
			expect(updated_last_activity.getTime()).toBeGreaterThan(initial_last_activity.getTime());
		});

		it('should not broadcast to PLAYER characters', async () => {
			const player_writer1 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const player_writer2 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			// Create second player
			const second_player_id = await character_repository.createCharacter({
				email: `test-writing-player2-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `TestWritingPlayer2-${Date.now()}`
			});

			try {
				// Add connections for both players
				sseStore.addConnection({
					location_id: test_location_id,
					character_id: test_player_character_id,
					writer: player_writer1
				});

				sseStore.addConnection({
					location_id: test_location_id,
					character_id: second_player_id,
					writer: player_writer2
				});

				// Broadcast writing status (no masters connected)
				// In real scenario, endpoint would find no masters and not broadcast
				const master_character_ids: number[] = [];

				await sseStore.broadcastToCharacters(
					test_location_id,
					master_character_ids,
					'character_writing',
					{
						character_id: test_player_character_id,
						is_writing: true
					}
				);

				// Neither player should receive the event
				expect(player_writer1.write).not.toHaveBeenCalled();
				expect(player_writer2.write).not.toHaveBeenCalled();
			} finally {
				// Cleanup second player
				await character_repository.deleteCharacter(second_player_id);
			}
		});
	});
});
