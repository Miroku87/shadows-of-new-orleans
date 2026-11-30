// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2026-05-27
//

import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock the repository factory so the calculator runs without a database
const getAbilityById = vi.fn();
const getPrivateCharacterById = vi.fn();

vi.mock('$lib/database/repository_factory', () => ({
	getAbilityRepository: () => ({ getAbilityById }),
	getCharacterRepository: () => ({ getPrivateCharacterById })
}));

import { calculateAbilityDiceRoll } from '$lib/server/chat/dice_roll_calculator';
import type { AbilityType } from '$lib/types/ability';

const SPARK_TOTAL = 4;
const TELEKINESIS_ID = 10;
const CHARACTER_ID = 1;

// Builds a character whose only relevant skill is spark (scintilla)
const buildCharacter = () => ({
	id: CHARACTER_ID,
	skills_set: {
		spark: { value: SPARK_TOTAL, bonus: 0, total: SPARK_TOTAL }
	},
	abilities: { common: [], race: [], race_at_birth: [], flaws: [] }
});

// Builds an ability of the given type with no skills modified
const buildAbility = (type: AbilityType) => ({
	id: TELEKINESIS_ID,
	name: 'Telecinesi',
	type,
	skills_modified: []
});

/**
 * Tests that the spark (scintilla) bonus is applied to birth abilities.
 * Regression test: race_at_birth abilities (e.g. telekinesis) were missing the
 * spark bonus that race abilities already received.
 */
describe('Dice Roll Calculator - spark bonus by ability type', () => {
	beforeEach(() => {
		getPrivateCharacterById.mockResolvedValue(buildCharacter());
	});

	it('adds the spark bonus for race_at_birth abilities (telekinesis)', async () => {
		getAbilityById.mockResolvedValue(buildAbility('race_at_birth'));

		const result = await calculateAbilityDiceRoll(CHARACTER_ID, TELEKINESIS_ID, 10);

		expect(result.ability_skill_modifier).toBe(SPARK_TOTAL);
		expect(result.ability_skill_name).toBe('spark');
		expect(result.total).toBe(result.dice_roll_result + SPARK_TOTAL);
	});

	it('adds the spark bonus for race abilities', async () => {
		getAbilityById.mockResolvedValue(buildAbility('race'));

		const result = await calculateAbilityDiceRoll(CHARACTER_ID, TELEKINESIS_ID, 10);

		expect(result.ability_skill_modifier).toBe(SPARK_TOTAL);
		expect(result.ability_skill_name).toBe('spark');
	});

	it('does not add the spark bonus for common abilities', async () => {
		getAbilityById.mockResolvedValue(buildAbility('common'));

		const result = await calculateAbilityDiceRoll(CHARACTER_ID, TELEKINESIS_ID, 10);

		expect(result.ability_skill_modifier).toBe(0);
		expect(result.ability_skill_name).toBe('');
	});
});
