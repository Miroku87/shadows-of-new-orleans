import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ChatMessageRepository } from '$lib/database/repositories/chat_message_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { MESSAGE_TYPE, MESSAGE_STATUS } from '$lib/types/chat';
import { LOCATION_TYPE } from '$lib/types/locations';

describe('ChatMessageRepository', () => {
	let message_repository: ChatMessageRepository;
	let location_repository: LocationRepository;
	let character_repository: CharacterRepository;
	let test_location_id: number;
	let test_character_id: number;
	let created_message_ids: number[] = [];

	beforeEach(async () => {
		message_repository = new ChatMessageRepository();
		location_repository = new LocationRepository();
		character_repository = new CharacterRepository();
		created_message_ids = [];

		// Create test location
		const location = await location_repository.create({
			handle: `test-chat-location-${Date.now()}`,
			name: `Test Chat Location ${Date.now()}`,
			description: 'Location for chat message tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location_id = location!.id;

		// Create test character
		test_character_id = await character_repository.createCharacter({
			email: `test-chat-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestChatUser-${Date.now()}`
		});
	});

	afterEach(async () => {
		// Cleanup - CASCADE will handle messages/dice_rolls automatically
		try {
			// Cleanup main test character (CASCADE handles messages)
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
			// Reset arrays even if cleanup fails
			created_message_ids = [];
		}
	});

	describe('create', () => {
		it('should create a simple public message', async () => {
			const message_data = {
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'This is a test message'
			};

			const message = await message_repository.create(message_data);
			if (message) {
				created_message_ids.push(message.id);
			}

			expect(message).toBeTruthy();
			expect(message?.message).toBe(message_data.message);
			expect(message?.message_type).toBe(MESSAGE_TYPE.PUBLIC);
			expect(message?.status).toBe(MESSAGE_STATUS.ACTIVE);
			expect(message?.created_at).toBeInstanceOf(Date);
		});

		it('should create message with character and message tags', async () => {
			const message_data = {
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Tagged message',
				character_tag: 'Serio',
				message_tag: 'Combattimento'
			};

			const message = await message_repository.create(message_data);
			if (message) {
				created_message_ids.push(message.id);
			}

			expect(message?.character_tag).toBe('Serio');
			expect(message?.message_tag).toBe('Combattimento');
		});

		it('should create message with dice rolls', async () => {
			const message_data = {
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.DICE_ROLL_ONLY,
				message: '',
				dice_rolls: [
					{
						ability_id: null,
						dice_sides: 20,
						dice_roll_result: 15,
						ability_skill_modifier: 0,
						ability_skill_name: null,
						ability_level_modifier: null,
						extra_modifier: 2,
						total: 17,
						visible_for_players: true
					}
				]
			};

			const message = await message_repository.create(message_data);
			if (message) {
				created_message_ids.push(message.id);
			}

			expect(message).toBeTruthy();
			expect(message?.dice_rolls).toBeTruthy();
			expect(message?.dice_rolls?.length).toBe(1);
			expect(message?.dice_rolls?.[0].dice_sides).toBe(20);
			expect(message?.dice_rolls?.[0].total).toBe(17);
		});

		it('should create whisper message with recipients', async () => {
			// Create another character as whisper recipient
			const recipient_id = await character_repository.createCharacter({
				email: `recipient-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `RecipientUser-${Date.now()}`
			});

			const message_data = {
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.WHISPER,
				message: 'Secret whisper message',
				whisper_recipients: [
					{
						recipient_character_id: recipient_id,
						is_master_group: false
					}
				]
			};

			const message = await message_repository.create(message_data);
			if (message) {
				created_message_ids.push(message.id);
			}

			// Cleanup recipient
			await character_repository.deleteCharacter(recipient_id);

			expect(message).toBeTruthy();
			expect(message?.message_type).toBe(MESSAGE_TYPE.WHISPER);
			expect(message?.whisper_recipients).toBeTruthy();
			expect(message?.whisper_recipients?.length).toBe(1);
		});

		it('should create whisper to master group with null recipient_character_id', async () => {
			const message_data = {
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.WHISPER,
				message: 'Secret message to all masters',
				whisper_recipients: [
					{
						recipient_character_id: null,
						is_master_group: true
					}
				]
			};

			const message = await message_repository.create(message_data);
			if (message) {
				created_message_ids.push(message.id);
			}

			expect(message).toBeTruthy();
			expect(message?.message_type).toBe(MESSAGE_TYPE.WHISPER);
			expect(message?.whisper_recipients).toBeTruthy();
			expect(message?.whisper_recipients?.length).toBe(1);
			expect(message?.whisper_recipients?.[0].recipient_character_id).toBeNull();
			expect(message?.whisper_recipients?.[0].is_master_group).toBe(true);
			expect(message?.whisper_recipients?.[0].recipient?.id).toBe(0);
			expect(message?.whisper_recipients?.[0].recipient?.name).toBe('Master');
		});

		it('should create master note message', async () => {
			const message_data = {
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.MASTER_NOTE,
				message: 'This is a master note describing the scene'
			};

			const message = await message_repository.create(message_data);
			if (message) {
				created_message_ids.push(message.id);
			}

			expect(message?.message_type).toBe(MESSAGE_TYPE.MASTER_NOTE);
		});
	});

	describe('findById', () => {
		it('should find message by id with all relations', async () => {
			const message_data = {
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Find me!',
				dice_rolls: [
					{
						ability_id: null,
						dice_sides: 6,
						dice_roll_result: 4,
						ability_skill_modifier: 0,
						ability_skill_name: null,
						ability_level_modifier: null,
						extra_modifier: 0,
						total: 4,
						visible_for_players: true
					}
				]
			};

			const created = await message_repository.create(message_data);
			if (created) {
				created_message_ids.push(created.id);

				const found = await message_repository.findById(created.id);

				expect(found).toBeTruthy();
				expect(found?.id).toBe(created.id);
				expect(found?.character).toBeTruthy();
				expect(found?.dice_rolls).toBeTruthy();
				expect(found?.dice_rolls?.length).toBe(1);
			}
		});

		it('should return null for non-existent message', async () => {
			const found = await message_repository.findById(999999);
			expect(found).toBeNull();
		});
	});

	describe('findByLocation', () => {
		it('should find messages for a location with pagination', async () => {
			// Create multiple messages
			for (let i = 0; i < 3; i++) {
				const message = await message_repository.create({
					location_id: test_location_id,
					character_id: test_character_id,
					message_type: MESSAGE_TYPE.PUBLIC,
					message: `Test message ${i + 1}`
				});
				if (message) created_message_ids.push(message.id);
			}

			const messages = await message_repository.findByLocation(
				test_location_id,
				2, // limit
				undefined // no cursor
			);

			expect(messages.length).toBeLessThanOrEqual(2);
			expect(messages.every((m) => m.location_id === test_location_id)).toBe(true);
		});

		it('should respect time window filter', async () => {
			const now = new Date();
			const message_data = {
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Recent message'
			};

			const message = await message_repository.create(message_data);
			if (message) created_message_ids.push(message.id);

			const since = new Date(now.getTime() - 3600000); // 1 hour ago
			const messages = await message_repository.findByLocation(
				test_location_id,
				10,
				undefined,
				since
			);

			expect(messages.some((m) => m.id === message!.id)).toBe(true);
		});
	});

	describe('softDelete', () => {
		it('should mark message as deleted', async () => {
			const message_data = {
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Message to delete'
			};

			const message = await message_repository.create(message_data);
			if (message) {
				created_message_ids.push(message.id);

				await message_repository.softDelete(message.id);

				const found = await message_repository.findById(message.id);
				expect(found?.status).toBe(MESSAGE_STATUS.DELETED);
			}
		});
	});

	describe('countByLocation', () => {
		it('should count messages in a location', async () => {
			// Create test messages
			for (let i = 0; i < 5; i++) {
				const message = await message_repository.create({
					location_id: test_location_id,
					character_id: test_character_id,
					message_type: MESSAGE_TYPE.PUBLIC,
					message: `Count test ${i + 1}`
				});
				if (message) created_message_ids.push(message.id);
			}

			const count = await message_repository.countByLocation(test_location_id);
			expect(count).toBeGreaterThanOrEqual(5);
		});

		it('should count only messages within time window', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Recent for count'
			});
			if (message) created_message_ids.push(message.id);

			const since = new Date(Date.now() - 3600000); // 1 hour ago
			const count = await message_repository.countByLocation(test_location_id, since);
			expect(count).toBeGreaterThanOrEqual(1);
		});
	});
});
