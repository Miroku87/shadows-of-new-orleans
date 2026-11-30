// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ChatMessageRepository } from '$lib/database/repositories/chat_message_repository';
import { DiceRollRepository } from '$lib/database/repositories/dice_roll_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { MESSAGE_TYPE } from '$lib/types/chat';
import { LOCATION_TYPE } from '$lib/types/locations';
import { sseStore } from '$lib/server/chat/sse_store';

/**
 * Integration tests for Broadcast Events
 * Tests that SSE events are properly broadcast when messages are created, deleted, or dice rolls are canceled
 */
describe('Chat Broadcast Events', () => {
	let message_repository: ChatMessageRepository;
	let dice_repository: DiceRollRepository;
	let location_repository: LocationRepository;
	let character_repository: CharacterRepository;

	let test_location_id: number;
	let test_character_id_1: number;
	let test_character_id_2: number;
	let test_character_id_3: number;
	let created_message_ids: number[] = [];
	let created_dice_roll_ids: number[] = [];

	beforeEach(async () => {
		message_repository = new ChatMessageRepository();
		dice_repository = new DiceRollRepository();
		location_repository = new LocationRepository();
		character_repository = new CharacterRepository();
		created_message_ids = [];
		created_dice_roll_ids = [];

		// Clear SSE store
		sseStore.clearAll();

		// Create test location
		const location = await location_repository.create({
			handle: `test-broadcast-location-${Date.now()}`,
			name: `Test Broadcast Location ${Date.now()}`,
			description: 'Location for broadcast tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location_id = location!.id;

		// Create test characters
		test_character_id_1 = await character_repository.createCharacter({
			email: `test-broadcast-1-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestBroadcast1-${Date.now()}`
		});

		test_character_id_2 = await character_repository.createCharacter({
			email: `test-broadcast-2-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestBroadcast2-${Date.now()}`
		});

		test_character_id_3 = await character_repository.createCharacter({
			email: `test-broadcast-3-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestBroadcast3-${Date.now()}`
		});
	});

	afterEach(async () => {
		// Cleanup - CASCADE will handle messages/dice_rolls automatically
		try {
			// Cleanup test characters (CASCADE handles messages/dice_rolls)
			if (test_character_id_1) {
				try {
					await character_repository.deleteCharacter(test_character_id_1);
				} catch (error) {
					console.error(`Failed to delete character 1:`, error);
				}
			}
			if (test_character_id_2) {
				try {
					await character_repository.deleteCharacter(test_character_id_2);
				} catch (error) {
					console.error(`Failed to delete character 2:`, error);
				}
			}
			if (test_character_id_3) {
				try {
					await character_repository.deleteCharacter(test_character_id_3);
				} catch (error) {
					console.error(`Failed to delete character 3:`, error);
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
			// Reset arrays even if cleanup fails
			created_message_ids = [];
			created_dice_roll_ids = [];

			// Clear SSE store
			sseStore.clearAll();
		}
	});

	describe('POST message broadcast', () => {
		it('should broadcast new_message to all connected characters in location', async () => {
			const writer1 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const writer2 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			// Connect two characters
			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_character_id_1,
				writer: writer1,
				connected_at: new Date()
			});

			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_character_id_2,
				writer: writer2,
				connected_at: new Date()
			});

			// Create a message
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id_1,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Test message for broadcast'
			});

			if (message) {
				created_message_ids.push(message.id);

				// Simulate broadcast (what the endpoint should do)
				await sseStore.broadcast(test_location_id, 'new_message', {
					message_id: message.id,
					character_id: message.character_id,
					message_type: message.message_type,
					message: message.message
				});
			}

			// Both connections should receive the event
			expect(writer1.write).toHaveBeenCalled();
			expect(writer2.write).toHaveBeenCalled();
		});
	});

	describe('POST whisper broadcast', () => {
		it('should broadcast new_message only to sender and recipients', async () => {
			const writer1 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const writer2 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const writer3 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			// Connect three characters
			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_character_id_1,
				writer: writer1,
				connected_at: new Date()
			});

			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_character_id_2,
				writer: writer2,
				connected_at: new Date()
			});

			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_character_id_3,
				writer: writer3,
				connected_at: new Date()
			});

			// Create a whisper message from character 1 to character 2
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id_1,
				message_type: MESSAGE_TYPE.WHISPER,
				message: 'Secret whisper',
				whisper_recipients: [
					{
						recipient_character_id: test_character_id_2,
						is_master_group: false
					}
				]
			});

			if (message) {
				created_message_ids.push(message.id);

				// Simulate broadcast to sender and recipients only
				const recipient_ids =
					message.whisper_recipients
						?.filter((r: { recipient_character_id: number | null }) => r.recipient_character_id !== null)
						.map((r: { recipient_character_id: number | null }) => r.recipient_character_id as number) || [];
				const whisper_character_ids = [message.character_id, ...recipient_ids];

				await sseStore.broadcastToCharacters(
					test_location_id,
					whisper_character_ids,
					'new_message',
					{
						message_id: message.id,
						character_id: message.character_id,
						message_type: message.message_type,
						message: message.message
					}
				);
			}

			// Sender and recipient should receive
			expect(writer1.write).toHaveBeenCalled();
			expect(writer2.write).toHaveBeenCalled();

			// Third character should NOT receive
			expect(writer3.write).not.toHaveBeenCalled();
		});
	});

	describe('DELETE message broadcast', () => {
		it('should broadcast message_deleted to all connected characters', async () => {
			const writer1 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const writer2 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			// Connect two characters
			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_character_id_1,
				writer: writer1,
				connected_at: new Date()
			});

			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_character_id_2,
				writer: writer2,
				connected_at: new Date()
			});

			// Create a message
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id_1,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Message to be deleted'
			});

			if (message) {
				created_message_ids.push(message.id);

				// Soft delete the message
				await message_repository.softDelete(message.id);

				// Simulate broadcast
				await sseStore.broadcast(test_location_id, 'message_deleted', {
					message_id: message.id
				});

				// Both connections should receive the event
				expect(writer1.write).toHaveBeenCalled();
				expect(writer2.write).toHaveBeenCalled();
			}
		});
	});

	describe('PATCH cancel dice broadcast', () => {
		it('should broadcast dice_roll_canceled to all connected characters', async () => {
			const writer1 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const writer2 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			// Connect two characters
			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_character_id_1,
				writer: writer1,
				connected_at: new Date()
			});

			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_character_id_2,
				writer: writer2,
				connected_at: new Date()
			});

			// Create a message first (dice rolls need a chat_message_id)
			const test_message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id_1,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Test message for dice roll'
			});

			if (test_message) {
				created_message_ids.push(test_message.id);
			}

			// Create a dice roll
			const dice_roll = await dice_repository.create({
				chat_message_id: test_message!.id,
				result: 15
			});

			if (dice_roll) {
				created_dice_roll_ids.push(dice_roll.id);

				// Cancel the dice roll
				await dice_repository.cancel(dice_roll.id);

				// Simulate broadcast
				await sseStore.broadcast(test_location_id, 'dice_roll_canceled', {
					dice_roll_id: dice_roll.id
				});

				// Both connections should receive the event
				expect(writer1.write).toHaveBeenCalled();
				expect(writer2.write).toHaveBeenCalled();
			}
		});
	});
});
