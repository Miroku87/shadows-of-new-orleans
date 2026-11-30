// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import type { DiceRollResult, AbilityModifierResult } from '$lib/types/chat';
import { getAbilityRepository, getCharacterRepository } from '$lib/database/repository_factory';
import { COMMON_ABILITY_LEVEL_BONUS } from '$lib/config/abilities';
import type { AbilityLevel, AbilityType } from '$lib/types/ability';
import type { SkillsSet } from '$lib/types/character';

// Ability types that receive the spark (scintilla) bonus on rolls: race
// abilities and birth (race_at_birth) abilities such as telekinesis.
const SPARK_BONUS_ABILITY_TYPES: AbilityType[] = ['race', 'race_at_birth'];

/**
 * Roll a dice with specified number of sides
 */
const rollDice = (sides: number): number => {
	return Math.floor(Math.random() * sides) + 1;
};

/**
 * Get ability modifier for a character's ability
 * Calculates skill modifier and level modifier separately
 */
const getAbilityModifier = async (
	character_id: number,
	ability_id: number,
	ability_skill_override?: string,
): Promise<AbilityModifierResult> => {
	// Get ability details
	const ability = await getAbilityRepository().getAbilityById(ability_id);
	if (!ability) {
		return {
			skill_modifier: 0,
			skill_name: '',
			level_modifier: null,
			ability_name: 'Unknown',
			ability_type: 'common'
		};
	}

	// Get character with skills
	const character = await getCharacterRepository().getPrivateCharacterById(character_id);
	if (!character) {
		return {
			skill_modifier: 0,
			skill_name: '',
			level_modifier: null,
			ability_name: ability.name,
			ability_type: ability.type
		};
	}

	if (ability_skill_override)
		ability.skills_modified = [ability_skill_override];

	// Get skills modified by this ability
	const skills_modified = ability.skills_modified || [];
	const skills: SkillsSet = character.skills_set;

	// Calculate base skill modifier
	let skill_modifier = 0;
	let skill_name = '';

	if (skills_modified.length > 0) {
		// Get the single skill value (with ability_skill_override there's always only one skill)
		skill_name = skills_modified[0];
		skill_modifier = skills[skill_name as keyof SkillsSet]?.total || 0;
	}

	// For race and birth abilities, add spark (scintilla) to skill modifier
	if (SPARK_BONUS_ABILITY_TYPES.includes(ability.type)) {
		const spark_value = skills.spark.total || 0;
		skill_modifier = skill_modifier + spark_value;

		// If no other skill is set, use spark as the display skill name
		if (!skill_name) {
			skill_name = 'spark';
		}
	}

	// Calculate level modifier only for common abilities
	let level_modifier: number | null = null;
	if (ability.type === 'common') {
		const char_ability = character.abilities.common.find((a: { id: number }) => a.id === ability_id);
		const ability_level = char_ability?.level;

		if (ability_level !== undefined) {
			level_modifier = COMMON_ABILITY_LEVEL_BONUS[ability_level as AbilityLevel];
		}
	}

	return {
		skill_modifier,
		skill_name,
		level_modifier,
		ability_name: ability.name,
		ability_type: ability.type
	};
};

/**
 * Calculate a dice roll for an ability
 */
export const calculateAbilityDiceRoll = async (
	character_id: number,
	ability_id: number,
	dice_sides: number = 10,
	extra_modifier: number = 0,
	ability_skill_override?: string,
): Promise<DiceRollResult> => {
	// Roll the dice
	const dice_roll_result = rollDice(dice_sides);

	// Get ability modifiers (includes spark for race abilities)
	const {
		skill_modifier,
		skill_name,
		level_modifier,
		ability_name
	} = await getAbilityModifier(character_id, ability_id, ability_skill_override);

	// Calculate total
	const total = dice_roll_result + skill_modifier + (level_modifier || 0) + extra_modifier;

	return {
		dice_sides,
		dice_roll_result,
		ability_skill_modifier: skill_modifier,
		ability_skill_name: skill_name,
		ability_level_modifier: level_modifier,
		extra_modifier,
		total,
		ability_id,
		ability_name
	};
};

/**
 * Calculate a pure dice roll without ability
 */
export const calculatePureDiceRoll = (
	dice_sides: number = 10,
	extra_modifier: number = 0
): DiceRollResult => {
	// Roll the dice
	const dice_roll_result = rollDice(dice_sides);

	// Calculate total
	const total = dice_roll_result + extra_modifier;

	return {
		dice_sides,
		dice_roll_result,
		ability_skill_modifier: 0,
		ability_skill_name: null,
		ability_level_modifier: null,
		extra_modifier,
		total,
		ability_id: null
	};
};

/**
 * Calculate a dice roll for a characteristic (skill-only roll)
 */
export const calculateCharacteristicDiceRoll = async (
	character_id: number,
	skill_name: string,
	dice_sides: number = 10,
	extra_modifier: number = 0
): Promise<DiceRollResult> => {
	// Roll the dice
	const dice_roll_result = rollDice(dice_sides);

	// Get character to retrieve skill value
	const character = await getCharacterRepository().getPrivateCharacterById(character_id);

	if (!character) {
		// Defensive: character not found, return roll without modifier
		return {
			dice_sides,
			dice_roll_result,
			ability_skill_modifier: 0,
			ability_skill_name: skill_name,
			ability_level_modifier: null,
			extra_modifier,
			total: dice_roll_result + extra_modifier,
			ability_id: null
		};
	}

	// Get skill value from character's skills_set
	const skills: SkillsSet = character.skills_set;
	const skill_modifier = skills[skill_name as keyof SkillsSet]?.total || 0;

	// Calculate total: dice + skill + extra
	const total = dice_roll_result + skill_modifier + extra_modifier;

	return {
		dice_sides,
		dice_roll_result,
		ability_skill_modifier: skill_modifier,
		ability_skill_name: skill_name,
		ability_level_modifier: null,
		extra_modifier,
		total,
		ability_id: null
	};
};

/**
 * Calculate multiple dice rolls (for abilities found in message)
 */
export const calculateDiceRollsForAbilities = async (
	character_id: number,
	ability_ids: number[],
	dice_sides: number = 10
): Promise<DiceRollResult[]> => {
	const results = await Promise.all(
		ability_ids.map((ability_id) => calculateAbilityDiceRoll(character_id, ability_id, dice_sides))
	);

	return results;
};
