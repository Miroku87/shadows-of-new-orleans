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
import { SSE_EVENT } from '$lib/types/sse';

/**
 * Integration tests for Chat Stream SSE endpoint
 * Tests the SSE connection, keep-alive, and presence management
 */
describe('Chat Stream SSE Endpoint', () => {
	let presence_repository: CharacterPresenceRepository;
	let location_repository: LocationRepository;
	let character_repository: CharacterRepository;

	let test_location_id: number;
	let test_character_id: number;

	beforeEach(async () => {
		presence_repository = new CharacterPresenceRepository();
		location_repository = new LocationRepository();
		character_repository = new CharacterRepository();

		// Clear SSE store
		sseStore.clearAll();

		// Create test location
		const location = await location_repository.create({
			handle: `test-stream-location-${Date.now()}`,
			name: `Test Stream Location ${Date.now()}`,
			description: 'Location for stream endpoint tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location_id = location!.id;

		// Create test character
		test_character_id = await character_repository.createCharacter({
			email: `test-stream-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestStreamChar-${Date.now()}`
		});
	});

	afterEach(async () => {
		// Cleanup - CASCADE will handle presence automatically
		try {
			// Cleanup main test character (CASCADE handles presence)
			if (test_character_id) {
				try {
					await character_repository.deleteCharacter(test_character_id);
				} catch (error) {
					console.error(`Failed to delete main character:`, error);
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

	describe('SSE Connection Management', () => {
		it('should register connection and upsert character presence', async () => {
			const mock_writer = {
				write: vi.fn(),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			// Add SSE connection (simulating what the endpoint does)
			const connection_id = sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_character_id,
				writer: mock_writer
			});

			// Upsert presence (simulating what the endpoint does)
			await presence_repository.upsert(test_location_id, test_character_id);

			// Verify connection was added
			expect(connection_id).toBeDefined();

			// Verify presence was created
			const presences = await presence_repository.findByLocation(test_location_id);
			expect(presences.length).toBe(1);
			expect(presences[0].character_id).toBe(test_character_id);
		});

		it('should cleanup connection on disconnect', async () => {
			const mock_writer = {
				write: vi.fn(),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			// Add connection
			const connection_id = sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_character_id,
				writer: mock_writer
			});

			// Remove connection (simulating disconnect)
			const removed = sseStore.removeConnection(connection_id);

			expect(removed).toBe(true);
			expect(mock_writer.close).toHaveBeenCalled();
		});
	});

	describe('Keep-alive Events', () => {
		it('should send keep-alive event through writer', async () => {
			const mock_writer = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_character_id,
				writer: mock_writer
			});

			// Simulate sending keep-alive
			await sseStore.broadcast(test_location_id, 'keep-alive', {});

			expect(mock_writer.write).toHaveBeenCalled();
		});
	});

	describe('Multiple Connections', () => {
		it('should handle multiple connections in same location', async () => {
			const mock_writer1 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const mock_writer2 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			// Create second test character
			const second_character_id = await character_repository.createCharacter({
				email: `test-stream-2-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `TestStreamChar2-${Date.now()}`
			});

			try {
				// Add two connections
				sseStore.addConnection({
					location_id: test_location_id,
					character_id: test_character_id,
					writer: mock_writer1
				});

				sseStore.addConnection({
					location_id: test_location_id,
					character_id: second_character_id,
					writer: mock_writer2
				});

				// Broadcast event
				await sseStore.broadcast(test_location_id, SSE_EVENT.NEW_MESSAGE, { data: 'test' });

				// Both connections should receive the event
				expect(mock_writer1.write).toHaveBeenCalled();
				expect(mock_writer2.write).toHaveBeenCalled();
			} finally {
				// Cleanup second character
				await character_repository.deleteCharacter(second_character_id);
			}
		});
	});
});
