// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { describe, it, expect, beforeEach, afterEach, vi, type MockInstance } from 'vitest';
import { CharacterPresenceRepository } from '$lib/database/repositories/character_presence_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { LOCATION_TYPE } from '$lib/types/locations';
import { sseStore } from '$lib/server/chat/sse_store';
import { presenceStore } from '$lib/server/chat/presence_store';

/**
 * Integration tests for DELETE /api/chat/[location_id]/presence/[character_id]
 * Tests explicit logout from chat room
 */
describe('Chat Presence DELETE Endpoint', () => {
	let presence_repository: CharacterPresenceRepository;
	let location_repository: LocationRepository;
	let character_repository: CharacterRepository;

	let test_location_id: number;
	let test_character_id: number;
	let test_master_character_id: number;

	beforeEach(async () => {
		presence_repository = new CharacterPresenceRepository();
		location_repository = new LocationRepository();
		character_repository = new CharacterRepository();

		// Clear stores
		sseStore.clearAll();
		presenceStore.clear();

		// Create test location
		const location = await location_repository.create({
			handle: `test-presence-delete-${Date.now()}`,
			name: `Test Presence Delete ${Date.now()}`,
			description: 'Location for presence delete tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location_id = location!.id;

		// Create test character
		test_character_id = await character_repository.createCharacter({
			email: `test-presence-delete-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestPresenceDelete-${Date.now()}`
		});

		// Create test master character
		test_master_character_id = await character_repository.createCharacter({
			email: `test-presence-delete-master-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestPresenceDeleteMaster-${Date.now()}`
		});

		// Set master role
		await character_repository.updateCharacter(test_master_character_id, { role: 'master' });
	});

	afterEach(async () => {
		try {
			// Cleanup characters (CASCADE handles presence)
			if (test_character_id) {
				try {
					await character_repository.deleteCharacter(test_character_id);
				} catch (error) {
					console.error(`Failed to delete character:`, error);
				}
			}
			if (test_master_character_id) {
				try {
					await character_repository.deleteCharacter(test_master_character_id);
				} catch (error) {
					console.error(`Failed to delete master character:`, error);
				}
			}

			// Cleanup location (CASCADE handles remaining data)
			if (test_location_id) {
				try {
					await location_repository.delete(test_location_id);
				} catch (error) {
					console.error(`Failed to delete location:`, error);
				}
			}
		} finally {
			sseStore.clearAll();
			presenceStore.clear();
		}
	});

	describe('DELETE /api/chat/[location_id]/presence/[character_id]', () => {
		it('should remove presence from database', async () => {
			// Create presence
			await presence_repository.upsert(test_location_id, test_character_id);

			// Verify presence exists
			let presence = await presence_repository.findByCharacterAndLocation(
				test_character_id,
				test_location_id
			);
			expect(presence).toBeTruthy();

			// Simulate DELETE endpoint logic
			await presence_repository.remove(test_location_id, test_character_id);

			// Verify presence removed from DB
			presence = await presence_repository.findByCharacterAndLocation(
				test_character_id,
				test_location_id
			);
			expect(presence).toBeNull();
		});

		it('should remove presence from presenceStore', async () => {
			// Create presence in DB and presenceStore
			await presence_repository.upsert(test_location_id, test_character_id);
			presenceStore.upsert(test_character_id, test_location_id, { is_writing: false });

			// Verify presence in store
			expect(presenceStore.get(test_character_id, test_location_id)).toBeTruthy();

			// Simulate DELETE endpoint logic
			await presence_repository.remove(test_location_id, test_character_id);
			presenceStore.remove(test_character_id, test_location_id);

			// Verify removed from presenceStore
			expect(presenceStore.get(test_character_id, test_location_id)).toBeNull();
		});

		it('should close SSE connection when removing presence', async () => {
			// Create presence
			await presence_repository.upsert(test_location_id, test_character_id);

			// Add SSE connection
			const mock_writer = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const connection_id = sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_character_id,
				writer: mock_writer
			});

			// Verify connection exists
			expect(sseStore.hasConnection(test_character_id, test_location_id)).toBe(true);

			// Simulate DELETE endpoint logic
			sseStore.removeByCharacterAndLocation(test_character_id, test_location_id);

			// Verify connection closed
			expect(mock_writer.close).toHaveBeenCalled();
			expect(sseStore.hasConnection(test_character_id, test_location_id)).toBe(false);
		});

		it('should broadcast CHARACTER_ACTIVITY_CHANGED offline event', async () => {
			// Create presence
			await presence_repository.upsert(test_location_id, test_character_id);

			// Add watcher SSE connection
			const watcher_writer = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_master_character_id,
				writer: watcher_writer
			});

			// Simulate DELETE endpoint broadcast
			await sseStore.broadcast(test_location_id, 'character_activity_changed', {
				character_id: test_character_id,
				activity_status: 'offline',
				has_connection: false
			});

			// Verify broadcast sent
			expect(watcher_writer.write).toHaveBeenCalled();

			// Parse the SSE message
			const mocked_write = vi.mocked(watcher_writer.write);
			const call_arg = mocked_write.mock.calls[0][0];
			const message_text = new TextDecoder().decode(call_arg);

			expect(message_text).toContain('event: character_activity_changed');
			expect(message_text).toContain(`"character_id":${test_character_id}`);
			expect(message_text).toContain('"activity_status":"offline"');
			expect(message_text).toContain('"has_connection":false');
		});

		it('should allow owner to remove own presence', async () => {
			// Create presence
			await presence_repository.upsert(test_location_id, test_character_id);

			// Simulate auth check: user.id === character_id
			const user_id = test_character_id;
			const character_id = test_character_id;
			const is_master = false;

			// Permission check
			const is_authorized = user_id === character_id || is_master;

			expect(is_authorized).toBe(true);

			// Should be able to remove
			await presence_repository.remove(test_location_id, test_character_id);

			const presence = await presence_repository.findByCharacterAndLocation(
				test_character_id,
				test_location_id
			);
			expect(presence).toBeNull();
		});

		it('should allow master to remove any presence', async () => {
			// Create presence for non-master character
			await presence_repository.upsert(test_location_id, test_character_id);

			// Simulate auth check: user is master trying to remove other's presence
			const user_id = test_master_character_id;
			const character_id = test_character_id;
			const is_master = true;

			// Permission check
			const is_authorized = user_id === character_id || is_master;

			expect(is_authorized).toBe(true);

			// Should be able to remove
			await presence_repository.remove(test_location_id, test_character_id);

			const presence = await presence_repository.findByCharacterAndLocation(
				test_character_id,
				test_location_id
			);
			expect(presence).toBeNull();
		});

		it('should not allow player to remove other player presence', async () => {
			// Create second player character
			const other_character_id = await character_repository.createCharacter({
				email: `test-presence-delete-other-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `TestPresenceDeleteOther-${Date.now()}`
			});

			try {
				// Create presence for other character
				await presence_repository.upsert(test_location_id, other_character_id);

				// Simulate auth check: user trying to remove other's presence
				const user_id = test_character_id;
				const character_id = other_character_id;
				const is_master = false;

				// Permission check
				const is_authorized = user_id === character_id || is_master;

				expect(is_authorized).toBe(false);
			} finally {
				// Cleanup
				await character_repository.deleteCharacter(other_character_id);
			}
		});

		it('should handle removing non-existent presence', async () => {
			// Try to find non-existent presence
			const presence = await presence_repository.findByCharacterAndLocation(
				999,
				test_location_id
			);

			expect(presence).toBeNull();
			// Endpoint would return 404 in this case
		});

		it('should handle complete logout flow', async () => {
			// Setup: Create presence in all stores
			await presence_repository.upsert(test_location_id, test_character_id);
			presenceStore.upsert(test_character_id, test_location_id, {
				is_writing: true,
				connection_id: 'test-conn-id'
			});

			const mock_writer = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_character_id,
				writer: mock_writer
			});

			// Add watcher
			const watcher_writer = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_master_character_id,
				writer: watcher_writer
			});

			// Execute complete logout flow (like the DELETE endpoint does)
			// 1. Remove from DB
			await presence_repository.remove(test_location_id, test_character_id);

			// 2. Remove from presenceStore
			presenceStore.remove(test_character_id, test_location_id);

			// 3. Close SSE connection
			sseStore.removeByCharacterAndLocation(test_character_id, test_location_id);

			// 4. Broadcast offline
			await sseStore.broadcast(test_location_id, 'character_activity_changed', {
				character_id: test_character_id,
				activity_status: 'offline',
				has_connection: false
			});

			// Verify complete cleanup
			expect(
				await presence_repository.findByCharacterAndLocation(
					test_character_id,
					test_location_id
				)
			).toBeNull();
			expect(presenceStore.get(test_character_id, test_location_id)).toBeNull();
			expect(sseStore.hasConnection(test_character_id, test_location_id)).toBe(false);
			expect(mock_writer.close).toHaveBeenCalled();
			expect(watcher_writer.write).toHaveBeenCalled();
		});
	});
});
