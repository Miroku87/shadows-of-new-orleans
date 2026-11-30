import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { randomUUID } from 'crypto';
import { ChatMessageRepository } from '$lib/database/repositories/chat_message_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { MESSAGE_TYPE } from '$lib/types/chat';
import { LOCATION_TYPE } from '$lib/types/locations';

// Generates a globally unique suffix for test fixtures. Date.now() can collide
// across runs (or within the same millisecond), causing duplicate-key errors on
// unique columns such as location handles when a previous cleanup did not run.
const uniqueSuffix = (): string => randomUUID();

/**
 * Integration tests for Chat Messages API endpoints
 * These test the complete flow of the API endpoints including validation,
 * database operations, and business logic
 */
describe('Chat Messages API Endpoints', () => {
	let message_repository: ChatMessageRepository;
	let location_repository: LocationRepository;
	let character_repository: CharacterRepository;

	let test_location_id: number;
	let test_player_character_id: number;
	let test_master_character_id: number;
	let created_message_ids: number[] = [];

	beforeEach(async () => {
		message_repository = new ChatMessageRepository();
		location_repository = new LocationRepository();
		character_repository = new CharacterRepository();
		created_message_ids = [];

		// Create test location
		const location = await location_repository.create({
			handle: `test-api-location-${uniqueSuffix()}`,
			name: `Test API Location ${uniqueSuffix()}`,
			description: 'Location for API endpoint tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location_id = location!.id;

		// Create test player character
		test_player_character_id = await character_repository.createCharacter({
			email: `test-api-player-${uniqueSuffix()}@example.com`,
			password: 'testpassword123',
			name: `TestAPIPlayer-${uniqueSuffix()}`
		});

		// Create test master character
		test_master_character_id = await character_repository.createCharacter({
			email: `test-api-master-${uniqueSuffix()}@example.com`,
			password: 'testpassword123',
			name: `TestAPIMaster-${uniqueSuffix()}`
		});
	});

	afterEach(async () => {
		// Cleanup - CASCADE will handle messages automatically
		try {
			// Cleanup test characters (CASCADE handles messages)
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
			// Reset arrays even if cleanup fails
			created_message_ids = [];
		}
	});

	describe('POST /api/chat/[location_id]/messages', () => {
		it('should create a simple public message', async () => {
			// This tests the repository layer which is what the endpoint uses
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_player_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'This is a simple test message'
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			expect(message).toBeTruthy();
			expect(message?.message).toBe('This is a simple test message');
			expect(message?.message_type).toBe(MESSAGE_TYPE.PUBLIC);
			expect(message?.character_id).toBe(test_player_character_id);
			expect(message?.location_id).toBe(test_location_id);
		});

		it('should create message with dice rolls', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_player_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Rolling dice for attack',
				dice_rolls: [
					{
						ability_id: null,
						dice_sides: 20,
						dice_roll_result: 15,
						ability_skill_modifier: 3,
					ability_skill_name: null,
					ability_level_modifier: null,
						extra_modifier: 2,
						total: 20,
						visible_for_players: true
					}
				]
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			expect(message).toBeTruthy();
			expect(message?.dice_rolls).toBeDefined();
			expect(message?.dice_rolls?.length).toBe(1);
			expect(message?.dice_rolls?.[0].total).toBe(20);
		});

		it('should create whisper message with recipients', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_player_character_id,
				message_type: MESSAGE_TYPE.WHISPER,
				message: 'Secret message to master',
				whisper_recipients: [
					{
						recipient_character_id: test_master_character_id,
						is_master_group: false
					}
				]
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			expect(message).toBeTruthy();
			expect(message?.message_type).toBe(MESSAGE_TYPE.WHISPER);
			expect(message?.whisper_recipients).toBeDefined();
			expect(message?.whisper_recipients?.length).toBe(1);
			expect(message?.whisper_recipients?.[0].recipient_character_id).toBe(
				test_master_character_id
			);
		});

		it('should create whisper to master group with null recipient_character_id', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_player_character_id,
				message_type: MESSAGE_TYPE.WHISPER,
				message: 'Secret message to all masters',
				whisper_recipients: [
					{
						recipient_character_id: null,
						is_master_group: true
					}
				]
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			expect(message).toBeTruthy();
			expect(message?.message_type).toBe(MESSAGE_TYPE.WHISPER);
			expect(message?.whisper_recipients).toBeDefined();
			expect(message?.whisper_recipients?.length).toBe(1);
			expect(message?.whisper_recipients?.[0].recipient_character_id).toBeNull();
			expect(message?.whisper_recipients?.[0].is_master_group).toBe(true);
			expect(message?.whisper_recipients?.[0].recipient?.id).toBe(0);
			expect(message?.whisper_recipients?.[0].recipient?.name).toBe('Master');
		});

		it('should create master note', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_master_character_id,
				message_type: MESSAGE_TYPE.MASTER_NOTE,
				message: 'Secret master note about the plot'
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			expect(message).toBeTruthy();
			expect(message?.message_type).toBe(MESSAGE_TYPE.MASTER_NOTE);
			expect(message?.message).toBe('Secret master note about the plot');
		});

		it('should include character information in created message', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_player_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Testing character info'
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			expect(message?.character).toBeDefined();
			expect(message?.character?.id).toBe(test_player_character_id);
			expect(message?.character?.name).toContain('TestAPIPlayer');
		});
	});

	describe('GET /api/chat/[location_id]/messages', () => {
		beforeEach(async () => {
			// Create some test messages for fetching
			for (let i = 0; i < 5; i++) {
				const message = await message_repository.create({
					location_id: test_location_id,
					character_id: test_player_character_id,
					message_type: MESSAGE_TYPE.PUBLIC,
					message: `Test message ${i + 1}`
				});
				if (message) {
					created_message_ids.push(message.id);
				}
			}
		});

		it('should retrieve paginated messages', async () => {
			const messages = await message_repository.findByLocationPaginated(test_location_id, 10);

			expect(messages).toBeDefined();
			expect(messages.length).toBeGreaterThan(0);
			expect(messages.length).toBeLessThanOrEqual(10);
		});

		it('should retrieve messages with before_id for pagination', async () => {
			const first_page = await message_repository.findByLocationPaginated(test_location_id, 3);
			expect(first_page.length).toBe(3);

			// Use the first message's ID for pagination
			const second_page = await message_repository.findByLocationPaginated(
				test_location_id,
				3,
				first_page[0].id
			);

			// Second page might be empty or have messages, depending on order
			expect(second_page).toBeDefined();
			expect(Array.isArray(second_page)).toBe(true);

			// If second page has messages, they should be different from first page
			if (second_page.length > 0) {
				expect(second_page[0].id).not.toBe(first_page[0].id);
			}
		});

		it('should include all message relations', async () => {
			const messages = await message_repository.findByLocationPaginated(test_location_id, 10);

			expect(messages[0]).toBeDefined();
			expect(messages[0].character).toBeDefined();
			expect(messages[0].dice_rolls).toBeDefined();
			expect(messages[0].item_usages).toBeDefined();
			expect(messages[0].whisper_recipients).toBeDefined();
		});

		it('should return empty array for location with no messages', async () => {
			// Create a new empty location
			const empty_location = await location_repository.create({
				handle: `empty-location-${uniqueSuffix()}`,
				name: `Empty Location ${uniqueSuffix()}`,
				description: 'Empty location',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			});

			const messages = await message_repository.findByLocationPaginated(empty_location!.id, 10);

			expect(messages).toBeDefined();
			expect(messages.length).toBe(0);

			// Cleanup
			await location_repository.delete(empty_location!.id);
		});
	});

	describe('DELETE /api/chat/[location_id]/messages/[message_id]', () => {
		it('should soft delete a message', async () => {
			// Create a message to delete
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_player_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Message to be deleted'
			});

			expect(message).toBeTruthy();
			created_message_ids.push(message!.id);

			// Soft delete the message
			await message_repository.softDelete(message!.id);

			// Verify it's not returned in queries
			const messages = await message_repository.findByLocationPaginated(test_location_id, 10);
			const deleted_message = messages.find((m) => m.id === message!.id);

			expect(deleted_message).toBeUndefined();
		});

		it('should mark message as deleted but not remove from database', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_player_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Message to soft delete'
			});

			expect(message).toBeTruthy();
			created_message_ids.push(message!.id);

			await message_repository.softDelete(message!.id);

			// Fetch directly by ID - should still exist in DB
			const fetched_message = await message_repository.findById(message!.id);
			expect(fetched_message).toBeTruthy();
			expect(fetched_message?.status).toBe('deleted');
		});
	});

	describe('Message validation scenarios', () => {
		it('should handle messages with tags', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_player_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Tagged message',
				character_tag: 'Serious',
				message_tag: 'Combat'
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			expect(message?.character_tag).toBe('Serious');
			expect(message?.message_tag).toBe('Combat');
		});

		it('should handle offgame notes', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_player_character_id,
				message_type: MESSAGE_TYPE.OFFGAME_NOTE,
				message: 'This is an out of character comment'
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			expect(message?.message_type).toBe(MESSAGE_TYPE.OFFGAME_NOTE);
		});

		it('should handle dice roll only messages', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_player_character_id,
				message_type: MESSAGE_TYPE.DICE_ROLL_ONLY,
				message: '',
				dice_rolls: [
					{
						ability_id: null,
						dice_sides: 20,
						dice_roll_result: 10,
						ability_skill_modifier: 0,
					ability_skill_name: null,
					ability_level_modifier: null,
						extra_modifier: 0,
						total: 10,
						visible_for_players: true
					}
				]
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			expect(message?.message_type).toBe(MESSAGE_TYPE.DICE_ROLL_ONLY);
			expect(message?.message).toBe('');
			expect(message?.dice_rolls?.length).toBe(1);
		});
	});
});
