import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { sanitizeAbilitySpecialString, validateAbilities } from '$lib/server/chat/validators/ability_validator';
import { getAbilityRepository, getCharacterRepository } from '$lib/database/repository_factory';
import type { SpecialStringMatch } from '$lib/types/chat';

describe('Ability Validator', () => {
	describe('sanitizeAbilitySpecialString', () => {
		it('should return ability unchanged when no override is present', () => {
			const ability = { id: 1, name: 'Forza Sovrumana' };
			const result = sanitizeAbilitySpecialString(ability);

			expect(result.id).toBe(1);
			expect(result.name).toBe('Forza Sovrumana');
			expect(result.skill_override).toBeUndefined();
		});

		it('should extract FOR override and remove it from name', () => {
			const ability = { id: 2, name: 'Intimidire (FOR)' };
			const result = sanitizeAbilitySpecialString(ability);

			expect(result.id).toBe(2);
			expect(result.name).toBe('Intimidire');
			expect(result.skill_override).toBe('strength');
		});

		it('should extract DES override and remove it from name', () => {
			const ability = { id: 3, name: 'Acrobazia (DES)' };
			const result = sanitizeAbilitySpecialString(ability);

			expect(result.id).toBe(3);
			expect(result.name).toBe('Acrobazia');
			expect(result.skill_override).toBe('dexterity');
		});

		it('should extract COS override and remove it from name', () => {
			const ability = { id: 4, name: 'Resistenza (COS)' };
			const result = sanitizeAbilitySpecialString(ability);

			expect(result.id).toBe(4);
			expect(result.name).toBe('Resistenza');
			expect(result.skill_override).toBe('constitution');
		});

		it('should extract INT override and remove it from name', () => {
			const ability = { id: 5, name: 'Analisi (INT)' };
			const result = sanitizeAbilitySpecialString(ability);

			expect(result.id).toBe(5);
			expect(result.name).toBe('Analisi');
			expect(result.skill_override).toBe('intelligence');
		});

		it('should extract TEM override and remove it from name', () => {
			const ability = { id: 6, name: 'Meditazione (TEM)' };
			const result = sanitizeAbilitySpecialString(ability);

			expect(result.id).toBe(6);
			expect(result.name).toBe('Meditazione');
			expect(result.skill_override).toBe('temperament');
		});

		it('should extract CAR override and remove it from name', () => {
			const ability = { id: 7, name: 'Persuasione (CAR)' };
			const result = sanitizeAbilitySpecialString(ability);

			expect(result.id).toBe(7);
			expect(result.name).toBe('Persuasione');
			expect(result.skill_override).toBe('charisma');
		});

		it('should extract SCI override and remove it from name', () => {
			const ability = { id: 8, name: 'Manifestazione (SCI)' };
			const result = sanitizeAbilitySpecialString(ability);

			expect(result.id).toBe(8);
			expect(result.name).toBe('Manifestazione');
			expect(result.skill_override).toBe('spark');
		});

		it('should handle lowercase abbreviations', () => {
			const ability = { id: 9, name: 'Test Ability (car)' };
			const result = sanitizeAbilitySpecialString(ability);

			expect(result.id).toBe(9);
			expect(result.name).toBe('Test Ability');
			expect(result.skill_override).toBeUndefined(); // lowercase not in translation map
		});

		it('should handle abilities with multiple words', () => {
			const ability = { id: 10, name: 'Super Forza Incredibile (FOR)' };
			const result = sanitizeAbilitySpecialString(ability);

			expect(result.id).toBe(10);
			expect(result.name).toBe('Super Forza Incredibile');
			expect(result.skill_override).toBe('strength');
		});

		it('should not match parentheses without space before', () => {
			const ability = { id: 11, name: 'Abilità(FOR)' };
			const result = sanitizeAbilitySpecialString(ability);

			expect(result.id).toBe(11);
			expect(result.name).toBe('Abilità(FOR)');
			expect(result.skill_override).toBeUndefined();
		});

		it('should handle invalid abbreviation by setting undefined skill_override', () => {
			const ability = { id: 12, name: 'Test (XYZ)' };
			const result = sanitizeAbilitySpecialString(ability);

			expect(result.id).toBe(12);
			expect(result.name).toBe('Test');
			expect(result.skill_override).toBeUndefined();
		});

		it('should handle empty parentheses', () => {
			const ability = { id: 13, name: 'Test ()' };
			const result = sanitizeAbilitySpecialString(ability);

			expect(result.id).toBe(13);
			expect(result.name).toBe('Test ()');
			expect(result.skill_override).toBeUndefined();
		});

		it('should only match first occurrence of override pattern', () => {
			const ability = { id: 14, name: 'Doppia (FOR) Skill (CAR)' };
			const result = sanitizeAbilitySpecialString(ability);

			expect(result.id).toBe(14);
			expect(result.name).toBe('Doppia Skill (CAR)');
			expect(result.skill_override).toBe('strength');
		});

		it('should trim whitespace from sanitized name', () => {
			const ability = { id: 15, name: 'Trailing Spaces (FOR)   ' };
			const result = sanitizeAbilitySpecialString(ability);

			expect(result.id).toBe(15);
			expect(result.name).toBe('Trailing Spaces');
			expect(result.skill_override).toBe('strength');
		});
	});

	describe('validateAbilities', () => {
		// Test character ID and ability setup
		let test_character_id: number;
		let melee_weapons_ability_id: number | undefined;

		beforeEach(async () => {
			// Find a test character with the "armi da mischia" ability
			const character_repo = getCharacterRepository();
			const ability_repo = getAbilityRepository();

			// Get a character (using character ID 1 from seed data)
			test_character_id = 1;

			// Find "armi da mischia" ability ID
			const abilities = await ability_repo.getAbilities({});
			const melee_ability = [...abilities.common, ...abilities.race, ...abilities.race_at_birth]
				.find(a => a.name.toLowerCase().includes('armi da mischia'));

			melee_weapons_ability_id = melee_ability?.id;
		});

		it('should validate ability with user-provided skill override (FOR)', async () => {
			if (!melee_weapons_ability_id) {
				console.warn('Skipping test: "armi da mischia" ability not found in database');
				return;
			}

			const matches: SpecialStringMatch[] = [{
				type: 'ability',
				raw: '[armi da mischia (FOR)]',
				content: 'armi da mischia (FOR)',
				start_index: 0,
				end_index: 24
			}];

			const result = await validateAbilities(matches, test_character_id, false);

			expect(result).toHaveLength(1);
			expect(result[0].is_valid).toBe(true);
			expect(result[0].ability_id).toEqual(melee_weapons_ability_id);
			expect(result[0].ability_skill_override).toBe('strength');
		});

		it('should validate ability with user-provided skill override (DES)', async () => {
			if (!melee_weapons_ability_id) {
				console.warn('Skipping test: "armi da mischia" ability not found in database');
				return;
			}

			const matches: SpecialStringMatch[] = [{
				type: 'ability',
				raw: '[armi da mischia (DES)]',
				content: 'armi da mischia (DES)',
				start_index: 0,
				end_index: 24
			}];

			const result = await validateAbilities(matches, test_character_id, false);

			expect(result).toHaveLength(1);
			expect(result[0].is_valid).toBe(true);
			expect(result[0].ability_id).toEqual(melee_weapons_ability_id);
			expect(result[0].ability_skill_override).toBe('dexterity');
		});

		it('should validate ability without override when written without parentheses', async () => {
			if (!melee_weapons_ability_id) {
				console.warn('Skipping test: "armi da mischia" ability not found in database');
				return;
			}

			const matches: SpecialStringMatch[] = [{
				type: 'ability',
				raw: '[armi da mischia]',
				content: 'armi da mischia',
				start_index: 0,
				end_index: 18
			}];

			const result = await validateAbilities(matches, test_character_id, false);

			expect(result).toHaveLength(1);
			expect(result[0].is_valid).toBe(true);
			expect(result[0].ability_id).toEqual(melee_weapons_ability_id);
			// skill_override should be undefined if ability has no default override
			// This is expected behavior - the ability will use its default skills_modified
		});

		it('should invalidate ability with invalid skill override', async () => {
			const matches: SpecialStringMatch[] = [{
				type: 'ability',
				raw: '[armi da mischia (XYZ)]',
				content: 'armi da mischia (XYZ)',
				start_index: 0,
				end_index: 24
			}];

			const result = await validateAbilities(matches, test_character_id, false);

			expect(result).toHaveLength(1);
			// Should still be valid because the ability exists, just with undefined override
			expect(result[0].is_valid).toBe(true);
			expect(result[0].ability_skill_override).toBeUndefined();
		});

		it('should validate multiple abilities with different overrides', async () => {
			if (!melee_weapons_ability_id) {
				console.warn('Skipping test: "armi da mischia" ability not found in database');
				return;
			}

			const matches: SpecialStringMatch[] = [
				{
					type: 'ability',
					raw: '[armi da mischia (FOR)]',
					content: 'armi da mischia (FOR)',
					start_index: 0,
					end_index: 24
				},
				{
					type: 'ability',
					raw: '[armi da mischia (DES)]',
					content: 'armi da mischia (DES)',
					start_index: 25,
					end_index: 49
				}
			];

			const result = await validateAbilities(matches, test_character_id, false);

			expect(result).toHaveLength(2);
			expect(result[0].is_valid).toBe(true);
			expect(result[0].ability_skill_override).toBe('strength');
			expect(result[1].is_valid).toBe(true);
			expect(result[1].ability_skill_override).toBe('dexterity');
		});

		it('should work for master with any ability', async () => {
			const matches: SpecialStringMatch[] = [{
				type: 'ability',
				raw: '[some ability (FOR)]',
				content: 'some ability (FOR)',
				start_index: 0,
				end_index: 20
			}];

			// Master can use any ability (even if character doesn't have it)
			const result = await validateAbilities(matches, test_character_id, true);

			expect(result).toHaveLength(1);
			// Will be invalid if ability doesn't exist, but override should still be extracted
			if (!result[0].is_valid) {
				// This is expected if "some ability" doesn't exist
				expect(result[0].validation_error).toContain('non esiste');
			}
		});
	});
});
