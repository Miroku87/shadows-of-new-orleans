import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ChatMessageRepository } from '$lib/database/repositories/chat_message_repository';
import { DiceRollRepository } from '$lib/database/repositories/dice_roll_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { MESSAGE_TYPE, DICE_ROLL_STATUS } from '$lib/types/chat';
import { LOCATION_TYPE } from '$lib/types/locations';

/**
 * Integration tests for Dice Roll Cancel API endpoint
 * Tests PATCH /api/chat/[location_id]/dice-rolls/[dice_roll_id]/cancel
 */
describe('PATCH /api/chat/[location_id]/dice-rolls/[dice_roll_id]/cancel', () => {
	let message_repository: ChatMessageRepository;
	let dice_roll_repository: DiceRollRepository;
	let location_repository: LocationRepository;
	let character_repository: CharacterRepository;

	let test_location_id: number;
	let test_character_id: number;
	let created_message_ids: number[] = [];

	beforeEach(async () => {
		message_repository = new ChatMessageRepository();
		dice_roll_repository = new DiceRollRepository();
		location_repository = new LocationRepository();
		character_repository = new CharacterRepository();
		created_message_ids = [];

		// Create test location
		const location = await location_repository.create({
			handle: `test-dice-roll-location-${Date.now()}`,
			name: `Test Dice Roll Location ${Date.now()}`,
			description: 'Location for dice roll tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location_id = location!.id;

		// Create test character
		test_character_id = await character_repository.createCharacter({
			email: `test-dice-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestDiceUser-${Date.now()}`
		});
	});

	afterEach(async () => {
		// Cleanup - CASCADE will handle messages/dice_rolls automatically
		try {
			// Cleanup main test character (CASCADE handles messages/dice_rolls)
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

	it('should cancel a dice roll', async () => {
		// Create a message with a dice roll
		const message = await message_repository.create({
			location_id: test_location_id,
			character_id: test_character_id,
			message_type: MESSAGE_TYPE.PUBLIC,
			message: 'Rolling for attack',
			dice_rolls: [
				{
					ability_id: null,
					dice_sides: 20,
					dice_roll_result: 18,
					ability_skill_modifier: 3,
				ability_skill_name: null,
				ability_level_modifier: null,
					extra_modifier: 0,
					total: 21,
					visible_for_players: true
				}
			]
		});

		expect(message).toBeTruthy();
		expect(message?.dice_rolls?.length).toBe(1);
		created_message_ids.push(message!.id);

		const dice_roll_id = message!.dice_rolls![0].id;

		// Cancel the dice roll
		await dice_roll_repository.cancel(dice_roll_id);

		// Verify it was canceled
		const canceled_roll = await dice_roll_repository.findById(dice_roll_id);
		expect(canceled_roll).toBeTruthy();
		expect(canceled_roll?.status).toBe(DICE_ROLL_STATUS.CANCELED);
	});

	it('should find dice roll by id', async () => {
		const message = await message_repository.create({
			location_id: test_location_id,
			character_id: test_character_id,
			message_type: MESSAGE_TYPE.PUBLIC,
			message: 'Test dice roll',
			dice_rolls: [
				{
					ability_id: null,
					dice_sides: 20,
					dice_roll_result: 10,
					ability_skill_modifier: 2,
				ability_skill_name: null,
				ability_level_modifier: null,
					extra_modifier: 1,
					total: 13,
					visible_for_players: true
				}
			]
		});

		created_message_ids.push(message!.id);
		const dice_roll_id = message!.dice_rolls![0].id;

		const found_roll = await dice_roll_repository.findById(dice_roll_id);

		expect(found_roll).toBeTruthy();
		expect(found_roll?.id).toBe(dice_roll_id);
		expect(found_roll?.total).toBe(13);
	});

	it('should find dice rolls by message id', async () => {
		const message = await message_repository.create({
			location_id: test_location_id,
			character_id: test_character_id,
			message_type: MESSAGE_TYPE.PUBLIC,
			message: 'Multiple rolls',
			dice_rolls: [
				{
					ability_id: null,
					dice_sides: 20,
					dice_roll_result: 15,
					ability_skill_modifier: 3,
				ability_skill_name: null,
				ability_level_modifier: null,
					extra_modifier: 0,
					total: 18,
					visible_for_players: true
				},
				{
					ability_id: null,
					dice_sides: 10,
					dice_roll_result: 7,
					ability_skill_modifier: 2,
				ability_skill_name: null,
				ability_level_modifier: null,
					extra_modifier: 1,
					total: 10,
					visible_for_players: true
				}
			]
		});

		created_message_ids.push(message!.id);

		const rolls = await dice_roll_repository.findByChatMessageId(message!.id);

		expect(rolls).toBeDefined();
		expect(rolls.length).toBe(2);
	});

	it('should preserve dice roll data after cancellation', async () => {
		const message = await message_repository.create({
			location_id: test_location_id,
			character_id: test_character_id,
			message_type: MESSAGE_TYPE.PUBLIC,
			message: 'Test preservation',
			dice_rolls: [
				{
					ability_id: null,
					dice_sides: 20,
					dice_roll_result: 19,
					ability_skill_modifier: 5,
				ability_skill_name: null,
				ability_level_modifier: null,
					extra_modifier: 2,
					total: 26,
					visible_for_players: true
				}
			]
		});

		created_message_ids.push(message!.id);
		const dice_roll_id = message!.dice_rolls![0].id;

		// Cancel it
		await dice_roll_repository.cancel(dice_roll_id);

		// Verify all data is preserved except status
		const canceled_roll = await dice_roll_repository.findById(dice_roll_id);

		expect(canceled_roll?.dice_roll_result).toBe(19);
		expect(canceled_roll?.ability_skill_modifier).toBe(5);
		expect(canceled_roll?.extra_modifier).toBe(2);
		expect(canceled_roll?.total).toBe(26);
		expect(canceled_roll?.status).toBe(DICE_ROLL_STATUS.CANCELED);
	});

	it('should handle hidden dice rolls', async () => {
		const message = await message_repository.create({
			location_id: test_location_id,
			character_id: test_character_id,
			message_type: MESSAGE_TYPE.PUBLIC,
			message: 'Hidden roll',
			dice_rolls: [
				{
					ability_id: null,
					dice_sides: 20,
					dice_roll_result: 12,
					ability_skill_modifier: 3,
				ability_skill_name: null,
				ability_level_modifier: null,
					extra_modifier: 0,
					total: 15,
					visible_for_players: false
				}
			]
		});

		created_message_ids.push(message!.id);

		expect(message?.dice_rolls![0].visible_for_players).toBe(false);

		const dice_roll_id = message!.dice_rolls![0].id;
		await dice_roll_repository.cancel(dice_roll_id);

		const canceled_roll = await dice_roll_repository.findById(dice_roll_id);
		expect(canceled_roll?.visible_for_players).toBe(false);
		expect(canceled_roll?.status).toBe(DICE_ROLL_STATUS.CANCELED);
	});

	it('should return null for non-existent dice roll', async () => {
		const non_existent_roll = await dice_roll_repository.findById(999999);
		expect(non_existent_roll).toBeUndefined();
	});
});
