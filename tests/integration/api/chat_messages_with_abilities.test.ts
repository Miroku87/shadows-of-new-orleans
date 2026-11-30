import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ChatMessageRepository } from '$lib/database/repositories/chat_message_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { AbilityRepository } from '$lib/database/repositories/ability_repository';
import { MESSAGE_TYPE } from '$lib/types/chat';
import { LOCATION_TYPE } from '$lib/types/locations';
import { processMessageForCreation } from '$lib/server/chat/message_processor';
import type { SendMessageFormData } from '$lib/types/chat';
import { database_connection } from '$lib/database/connection';

/**
 * Helper function to create a message using the real message processor
 */
const createMessageWithAbilities = async (
	character_id: number,
	location_id: number,
	message: string,
	is_master: boolean
) => {
	// Prepare validated data (simulating what comes from validateMessageFormData)
	const validated_data: SendMessageFormData = {
		message,
		message_type: MESSAGE_TYPE.PUBLIC,
		dice_rolls: []
	};

	// Process message using the real function from the endpoint
	const create_data = await processMessageForCreation(
		character_id,
		location_id,
		validated_data,
		is_master
	);

	// Save to database
	const message_repository = new ChatMessageRepository();
	return await message_repository.create(create_data);
};

/**
 * Helper function to create a test ability with skill override
 */
const createTestAbilityWithOverride = async (
	name: string,
	skill_abbreviation: string,
	base_stat: string
): Promise<number> => {
	const db = database_connection.getDB();
	const { abilities, ability_skills_modified } = await import('$lib/database/schema');

	// Insert ability
	const result = await db.insert(abilities).values({
		name: `${name} (${skill_abbreviation})`,
		type: 'common',
		use_type: 'active',
		description: `Test ability with ${skill_abbreviation} override`,
		cost: 1
	});

	const ability_id = Number(result[0].insertId);

	// Add base stat
	await db.insert(ability_skills_modified).values({
		ability_id,
		skill_name: base_stat
	});

	return ability_id;
};

/**
 * Helper function to assign ability to character
 */
const assignAbilityToCharacter = async (
	character_id: number,
	ability_id: number
): Promise<void> => {
	const db = database_connection.getDB();
	const { character_abilities } = await import('$lib/database/schema');

	await db.insert(character_abilities).values({
		character_id,
		ability_id,
		level: 1
	});
};

/**
 * Helper function to set character stats
 */
const setCharacterStats = async (
	character_id: number,
	stats: Record<string, number>
): Promise<void> => {
	const db = database_connection.getDB();
	const { character_skills } = await import('$lib/database/schema');
	const { eq, and } = await import('drizzle-orm');

	for (const [skill_name, value] of Object.entries(stats)) {
		// Check if stat already exists
		const existing = await db
			.select()
			.from(character_skills)
			.where(
				and(
					eq(character_skills.character_id, character_id),
					eq(character_skills.skill_name, skill_name)
				)
			)
			.limit(1);

		if (existing.length > 0) {
			// Update existing stat
			await db
				.update(character_skills)
				.set({ value })
				.where(
					and(
						eq(character_skills.character_id, character_id),
						eq(character_skills.skill_name, skill_name)
					)
				);
		} else {
			// Insert new stat
			await db.insert(character_skills).values({
				character_id,
				skill_name,
				value
			});
		}
	}
};

/**
 * Integration tests for messages with abilities and special strings
 * Tests the complete flow from message parsing to dice roll creation
 */
describe('Chat Messages with Abilities - End-to-End', () => {
	let location_repository: LocationRepository;
	let character_repository: CharacterRepository;
	let ability_repository: AbilityRepository;

	let test_location_id: number;
	let test_player_character_id: number;
	let test_master_character_id: number;
	let created_ability_ids: number[] = [];

	beforeEach(async () => {
		location_repository = new LocationRepository();
		character_repository = new CharacterRepository();
		ability_repository = new AbilityRepository();
		created_ability_ids = [];

		// Create test location
		const location = await location_repository.create({
			handle: `test-abilities-location-${Date.now()}`,
			name: `Test Abilities Location ${Date.now()}`,
			description: 'Location for ability integration tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location_id = location!.id;

		// Create test player character
		test_player_character_id = await character_repository.createCharacter({
			email: `test-abilities-player-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestAbilitiesPlayer-${Date.now()}`
		});

		// Create test master character
		test_master_character_id = await character_repository.createCharacter({
			email: `test-abilities-master-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestAbilitiesMaster-${Date.now()}`
		});

		// Set character stats
		await setCharacterStats(test_player_character_id, {
			strength: 5,
			dexterity: 3,
			constitution: 4,
			intelligence: 6,
			temperament: 4,
			charisma: 7,
			spark: 2
		});

		await setCharacterStats(test_master_character_id, {
			strength: 4,
			dexterity: 4,
			constitution: 4,
			intelligence: 5,
			temperament: 5,
			charisma: 6,
			spark: 3
		});
	});

	afterEach(async () => {
		try {
			// Cleanup created abilities
			if (created_ability_ids.length > 0) {
				const db = database_connection.getDB();
				const { abilities } = await import('$lib/database/schema');
				const { inArray } = await import('drizzle-orm');

				for (const ability_id of created_ability_ids) {
					try {
						await db.delete(abilities).where(inArray(abilities.id, [ability_id]));
					} catch (error) {
						console.error(`Failed to delete ability ${ability_id}:`, error);
					}
				}
			}

			// Cleanup test characters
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

			// Cleanup main test location
			if (test_location_id) {
				try {
					await location_repository.delete(test_location_id);
				} catch (error) {
					console.error(`Failed to delete main location:`, error);
				}
			}
		} finally {
			created_ability_ids = [];
		}
	});

	describe('Auto-create dice rolls for abilities', () => {
		it('should auto-create dice roll for ability in message', async () => {
			// Create a test ability
			const ability_id = await createTestAbilityWithOverride('Test Power', 'FOR', 'strength');
			created_ability_ids.push(ability_id);

			// Assign ability to character
			await assignAbilityToCharacter(test_player_character_id, ability_id);

			// Send message with ability
			const message = await createMessageWithAbilities(
				test_player_character_id,
				test_location_id,
				'I use my [Test Power] to attack!',
				false
			);

			expect(message).toBeTruthy();
			expect(message?.message).toBe('I use my [Test Power] to attack!');
			expect(message?.dice_rolls).toBeDefined();
			expect(message?.dice_rolls?.length).toBe(1);
			expect(message?.dice_rolls?.[0].ability_id).toBe(ability_id);
			expect(message?.dice_rolls?.[0].dice_sides).toBe(10);
			expect(message?.dice_rolls?.[0].ability_skill_modifier).toBe(5); // strength stat
			// Total = dice (1-10) + strength (5) + level_modifier (1 for level 1)
			expect(message?.dice_rolls?.[0].total).toBeGreaterThanOrEqual(7); // 1 + 5 + 1
			expect(message?.dice_rolls?.[0].total).toBeLessThanOrEqual(16); // 10 + 5 + 1
		});

		it('should auto-create dice roll with skill override', async () => {
			// Create ability that uses strength but has CAR override
			const ability_id = await createTestAbilityWithOverride('Intimidate', 'CAR', 'strength');
			created_ability_ids.push(ability_id);

			// Assign ability to character
			await assignAbilityToCharacter(test_player_character_id, ability_id);

			// Send message with ability (without override annotation)
			const message = await createMessageWithAbilities(
				test_player_character_id,
				test_location_id,
				'I try to [Intimidate] the guard',
				false
			);

			expect(message).toBeTruthy();
			expect(message?.dice_rolls).toBeDefined();
			expect(message?.dice_rolls?.length).toBe(1);
			expect(message?.dice_rolls?.[0].ability_id).toBe(ability_id);
			// Should use charisma (7) instead of strength (5) due to override
			expect(message?.dice_rolls?.[0].ability_skill_modifier).toBe(7);
			expect(message?.dice_rolls?.[0].ability_skill_name).toBe('charisma');
			// Total = dice (1-10) + charisma (7) + level_modifier (1 for level 1)
			expect(message?.dice_rolls?.[0].total).toBeGreaterThanOrEqual(9); // 1 + 7 + 1
			expect(message?.dice_rolls?.[0].total).toBeLessThanOrEqual(18); // 10 + 7 + 1
		});

		it('should handle multiple abilities with and without override', async () => {
			// Create ability without override
			const ability1_id = await createTestAbilityWithOverride('Super Strength', 'FOR', 'strength');
			created_ability_ids.push(ability1_id);

			// Create ability with INT override
			const ability2_id = await createTestAbilityWithOverride('Analyze', 'INT', 'temperament');
			created_ability_ids.push(ability2_id);

			// Assign both abilities
			await assignAbilityToCharacter(test_player_character_id, ability1_id);
			await assignAbilityToCharacter(test_player_character_id, ability2_id);

			// Send message with both abilities
			const message = await createMessageWithAbilities(
				test_player_character_id,
				test_location_id,
				'I use [Super Strength] and then [Analyze] the situation',
				false
			);

			expect(message).toBeTruthy();
			expect(message?.dice_rolls).toBeDefined();
			expect(message?.dice_rolls?.length).toBe(2);

			// First ability uses strength
			const roll1 = message?.dice_rolls?.find((r: { ability_id: number | null }) => r.ability_id === ability1_id);
			expect(roll1).toBeDefined();
			expect(roll1?.ability_skill_modifier).toBe(5); // strength

			// Second ability uses intelligence override
			const roll2 = message?.dice_rolls?.find((r: { ability_id: number | null }) => r.ability_id === ability2_id);
			expect(roll2).toBeDefined();
			expect(roll2?.ability_skill_modifier).toBe(6); // intelligence
			expect(roll2?.ability_skill_name).toBe('intelligence');
		});

		it('should not create duplicate dice rolls', async () => {
			// Create a test ability
			const ability_id = await createTestAbilityWithOverride('Repeated Ability', 'FOR', 'strength');
			created_ability_ids.push(ability_id);

			// Assign ability to character
			await assignAbilityToCharacter(test_player_character_id, ability_id);

			// Send message with same ability twice
			const message = await createMessageWithAbilities(
				test_player_character_id,
				test_location_id,
				'I use [Repeated Ability] and then [Repeated Ability] again',
				false
			);

			expect(message).toBeTruthy();
			expect(message?.dice_rolls).toBeDefined();
			// Should create only 1 dice roll (no duplicates)
			expect(message?.dice_rolls?.length).toBe(1);
			expect(message?.dice_rolls?.[0].ability_id).toBe(ability_id);
		});

		it('should handle ability not owned by character', async () => {
			// Create an ability but don't assign it to the character
			const ability_id = await createTestAbilityWithOverride('Unowned Ability', 'FOR', 'strength');
			created_ability_ids.push(ability_id);

			// Send message with unowned ability
			const message = await createMessageWithAbilities(
				test_player_character_id,
				test_location_id,
				'I try to use [Unowned Ability]',
				false
			);

			expect(message).toBeTruthy();
			expect(message?.message).toBe('I try to use [Unowned Ability]');
			// Should not create any dice roll because ability is not owned
			expect(message?.dice_rolls).toEqual([]);
		});

		it('should allow master to use any ability', async () => {
			// Create an ability but don't assign it to the master
			const ability_id = await createTestAbilityWithOverride('Master Only Ability', 'INT', 'intelligence');
			created_ability_ids.push(ability_id);

			// Send message as master with unassigned ability
			const message = await createMessageWithAbilities(
				test_master_character_id,
				test_location_id,
				'As master, I use [Master Only Ability]',
				true // is_master = true
			);

			expect(message).toBeTruthy();
			expect(message?.dice_rolls).toBeDefined();
			// Master can use any ability, so dice roll should be created
			expect(message?.dice_rolls?.length).toBe(1);
			expect(message?.dice_rolls?.[0].ability_id).toBe(ability_id);
			expect(message?.dice_rolls?.[0].ability_skill_modifier).toBe(5); // master's intelligence
		});
	});

	describe('Edge cases with skill overrides', () => {
		it('should handle all skill abbreviations correctly', async () => {
			const abbreviations = [
				{ abbr: 'FOR', stat: 'strength', expected: 5 },
				{ abbr: 'DES', stat: 'dexterity', expected: 3 },
				{ abbr: 'COS', stat: 'constitution', expected: 4 },
				{ abbr: 'INT', stat: 'intelligence', expected: 6 },
				{ abbr: 'TEM', stat: 'temperament', expected: 4 },
				{ abbr: 'CAR', stat: 'charisma', expected: 7 },
				{ abbr: 'SCI', stat: 'spark', expected: 2 }
			];

			for (const { abbr, stat, expected } of abbreviations) {
				const ability_id = await createTestAbilityWithOverride(`Test ${abbr}`, abbr, 'strength');
				created_ability_ids.push(ability_id);
				await assignAbilityToCharacter(test_player_character_id, ability_id);

				const message = await createMessageWithAbilities(
					test_player_character_id,
					test_location_id,
					`Using [Test ${abbr}]`,
					false
				);

				expect(message?.dice_rolls?.length).toBe(1);
				expect(message?.dice_rolls?.[0].ability_skill_modifier).toBe(expected);
				expect(message?.dice_rolls?.[0].ability_skill_name).toBe(stat);
			}
		});

		it('should handle message with no abilities', async () => {
			const message = await createMessageWithAbilities(
				test_player_character_id,
				test_location_id,
				'Just a regular message with no special strings',
				false
			);

			expect(message).toBeTruthy();
			expect(message?.message).toBe('Just a regular message with no special strings');
			expect(message?.dice_rolls).toEqual([]);
		});

		it('should handle empty message with abilities', async () => {
			const ability_id = await createTestAbilityWithOverride('Quick Action', 'DES', 'dexterity');
			created_ability_ids.push(ability_id);
			await assignAbilityToCharacter(test_player_character_id, ability_id);

			const message = await createMessageWithAbilities(
				test_player_character_id,
				test_location_id,
				'[Quick Action]',
				false
			);

			expect(message).toBeTruthy();
			expect(message?.message).toBe('[Quick Action]');
			expect(message?.dice_rolls?.length).toBe(1);
			expect(message?.dice_rolls?.[0].ability_skill_modifier).toBe(3); // dexterity
		});

		it('should create separate dice rolls for same ability with different skill overrides', async () => {
			// Create an ability without built-in override (name without parentheses)
			const db = database_connection.getDB();
			const { abilities, ability_skills_modified } = await import('$lib/database/schema');

			// Insert ability WITHOUT override in the name
			const result = await db.insert(abilities).values({
				name: 'armi da mischia',
				type: 'common',
				use_type: 'active',
				description: 'Test melee weapons ability',
				cost: 1
			});

			const ability_id = Number(result[0].insertId);
			created_ability_ids.push(ability_id);

			// Add base stat (strength)
			await db.insert(ability_skills_modified).values({
				ability_id,
				skill_name: 'strength'
			});

			await assignAbilityToCharacter(test_player_character_id, ability_id);

			// Send message with same ability but different skill overrides
			const message = await createMessageWithAbilities(
				test_player_character_id,
				test_location_id,
				'[armi da mischia (FOR)] and [armi da mischia (DES)]',
				false
			);

			expect(message).toBeTruthy();
			expect(message?.dice_rolls).toBeDefined();
			// Should create 2 separate dice rolls with different modifiers
			expect(message?.dice_rolls?.length).toBe(2);

			// First roll should use strength (FOR)
			const for_roll = message?.dice_rolls?.[0];
			expect(for_roll?.ability_id).toBe(ability_id);
			expect(for_roll?.ability_skill_modifier).toBe(5); // strength = 5
			expect(for_roll?.ability_skill_name).toBe('strength');

			// Second roll should use dexterity (DES)
			const des_roll = message?.dice_rolls?.[1];
			expect(des_roll?.ability_id).toBe(ability_id);
			expect(des_roll?.ability_skill_modifier).toBe(3); // dexterity = 3
			expect(des_roll?.ability_skill_name).toBe('dexterity');
		});

		it('should add spark modifier for race abilities', async () => {
			const db = database_connection.getDB();
			const { abilities, ability_skills_modified } = await import('$lib/database/schema');

			// Create a race ability (type = 'race')
			const result = await db.insert(abilities).values({
				name: 'Test Race Ability',
				type: 'race',
				use_type: 'active',
				description: 'Test race ability that should use spark + skill',
				cost: 1
			});

			const ability_id = Number(result[0].insertId);
			created_ability_ids.push(ability_id);

			// Add strength as the base skill for this ability
			await db.insert(ability_skills_modified).values({
				ability_id,
				skill_name: 'strength'
			});

			// Assign ability to character
			await assignAbilityToCharacter(test_player_character_id, ability_id);

			// Send message with race ability
			const message = await createMessageWithAbilities(
				test_player_character_id,
				test_location_id,
				'I use [Test Race Ability]',
				false
			);

			expect(message).toBeTruthy();
			expect(message?.dice_rolls).toBeDefined();
			expect(message?.dice_rolls?.length).toBe(1);
			expect(message?.dice_rolls?.[0].ability_id).toBe(ability_id);
			// Should use strength (5) + spark (2) = 7 for race abilities
			expect(message?.dice_rolls?.[0].ability_skill_modifier).toBe(7);
			expect(message?.dice_rolls?.[0].ability_skill_name).toBe('strength');
			// Total = dice (1-10) + (strength + spark) (7) + no level modifier for race
			expect(message?.dice_rolls?.[0].total).toBeGreaterThanOrEqual(8); // 1 + 7
			expect(message?.dice_rolls?.[0].total).toBeLessThanOrEqual(17); // 10 + 7
		});
	});
});
