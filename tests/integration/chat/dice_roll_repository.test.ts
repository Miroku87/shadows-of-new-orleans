import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { DiceRollRepository } from '$lib/database/repositories/dice_roll_repository';
import { ChatMessageRepository } from '$lib/database/repositories/chat_message_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { MESSAGE_TYPE, DICE_ROLL_STATUS } from '$lib/types/chat';
import { LOCATION_TYPE } from '$lib/types/locations';

describe('DiceRollRepository', () => {
	let dice_roll_repository: DiceRollRepository;
	let message_repository: ChatMessageRepository;
	let location_repository: LocationRepository;
	let character_repository: CharacterRepository;
	let test_location_id: number;
	let test_character_id: number;
	let test_message_id: number;
	let created_message_ids: number[] = [];

	beforeEach(async () => {
		dice_roll_repository = new DiceRollRepository();
		message_repository = new ChatMessageRepository();
		location_repository = new LocationRepository();
		character_repository = new CharacterRepository();
		created_message_ids = [];

		// Generate unique timestamp with microseconds to avoid collisions
		const unique_id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

		// Create test location
		const location = await location_repository.create({
			handle: `test-dice-location-${unique_id}`,
			name: `Test Dice Location ${unique_id}`,
			description: 'Location for dice roll tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location_id = location!.id;

		// Create test character
		test_character_id = await character_repository.createCharacter({
			email: `test-dice-${unique_id}@example.com`,
			password: 'testpassword123',
			name: `TestDiceUser-${unique_id}`
		});

		// Create test message with dice rolls
		const message = await message_repository.create({
			location_id: test_location_id,
			character_id: test_character_id,
			message_type: MESSAGE_TYPE.DICE_ROLL_ONLY,
			message: '',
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
				},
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
		});
		test_message_id = message!.id;
		created_message_ids.push(test_message_id);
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

	describe('findById', () => {
		it('should find dice roll by id', async () => {
			const dice_rolls = await dice_roll_repository.findByChatMessageId(test_message_id);
			expect(dice_rolls.length).toBeGreaterThan(0);

			const dice_roll_id = dice_rolls[0].id;
			const found = await dice_roll_repository.findById(dice_roll_id);

			expect(found).toBeTruthy();
			expect(found?.id).toBe(dice_roll_id);
			expect(found?.chat_message_id).toBe(test_message_id);
			expect(found?.status).toBe(DICE_ROLL_STATUS.VALID);
		});

		it('should return undefined for non-existent dice roll', async () => {
			const found = await dice_roll_repository.findById(999999);
			expect(found).toBeUndefined();
		});
	});

	describe('findByChatMessageId', () => {
		it('should find all dice rolls for a message', async () => {
			const dice_rolls = await dice_roll_repository.findByChatMessageId(test_message_id);

			expect(dice_rolls.length).toBe(2);
			expect(dice_rolls[0].dice_sides).toBe(20);
			expect(dice_rolls[0].total).toBe(20);
			expect(dice_rolls[1].dice_sides).toBe(6);
			expect(dice_rolls[1].total).toBe(4);
		});

		it('should return empty array for message with no dice rolls', async () => {
			// Create message without dice rolls
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'No dice here'
			});
			created_message_ids.push(message!.id);

			const dice_rolls = await dice_roll_repository.findByChatMessageId(message!.id);
			expect(dice_rolls).toEqual([]);
		});
	});

	describe('cancel', () => {
		it('should cancel a dice roll', async () => {
			const dice_rolls = await dice_roll_repository.findByChatMessageId(test_message_id);
			const dice_roll_id = dice_rolls[0].id;

			await dice_roll_repository.cancel(dice_roll_id);

			const cancelled = await dice_roll_repository.findById(dice_roll_id);
			expect(cancelled?.status).toBe(DICE_ROLL_STATUS.CANCELED);
		});

		it('should not throw when canceling non-existent dice roll', async () => {
			await expect(dice_roll_repository.cancel(999999)).resolves.not.toThrow();
		});
	});

	describe('dice roll properties', () => {
		it('should have correct dice roll calculation', async () => {
			const dice_rolls = await dice_roll_repository.findByChatMessageId(test_message_id);
			const first_roll = dice_rolls[0];

			// Total = dice_roll_result + ability_skill_modifier + ability_level_modifier + extra_modifier
			const expected_total =
				first_roll.dice_roll_result +
				(first_roll.ability_skill_modifier ?? 0) +
				(first_roll.ability_level_modifier ?? 0) +
				(first_roll.extra_modifier ?? 0);
			expect(first_roll.total).toBe(expected_total);
		});

		it('should handle hidden dice rolls', async () => {
			// Create message with hidden dice roll
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.DICE_ROLL_ONLY,
				message: '',
				dice_rolls: [
					{
						ability_id: null,
						dice_sides: 20,
						dice_roll_result: 18,
						ability_skill_modifier: 0,
						ability_skill_name: null,
						ability_level_modifier: null,
						extra_modifier: 0,
						total: 18,
						visible_for_players: false
					}
				]
			});
			created_message_ids.push(message!.id);

			const dice_rolls = await dice_roll_repository.findByChatMessageId(message!.id);
			expect(dice_rolls[0].visible_for_players).toBe(false);
		});
	});
});
