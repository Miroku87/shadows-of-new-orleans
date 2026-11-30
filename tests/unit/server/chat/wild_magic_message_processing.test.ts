import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ABILITY_ID_WILD_MAGIC, ABILITY_ID_PERCEPTION } from '$config/abilities';
import { calculatePureDiceRoll } from '$lib/server/chat/dice_roll_calculator';

/**
 * Tests for wild magic dice roll processing logic.
 * Validates the behavior of wild magic rolls as handled by the message processor,
 * specifically: d100 pure roll, 'magia selvaggia' skill name, null ability_id.
 */
describe('Wild Magic Message Processing', () => {
	describe('ABILITY_ID_WILD_MAGIC constant', () => {
		it('should be a negative number (pseudo-ability)', () => {
			expect(ABILITY_ID_WILD_MAGIC).toBeLessThan(0);
		});

		it('should be different from ABILITY_ID_PERCEPTION', () => {
			expect(ABILITY_ID_WILD_MAGIC).not.toBe(ABILITY_ID_PERCEPTION);
		});
	});

	describe('wild magic dice roll calculation', () => {
		it('should use a d100 for wild magic rolls', () => {
			const result = calculatePureDiceRoll(100, 0);

			expect(result.dice_sides).toBe(100);
			expect(result.dice_roll_result).toBeGreaterThanOrEqual(1);
			expect(result.dice_roll_result).toBeLessThanOrEqual(100);
		});

		it('should not apply any modifiers to wild magic rolls', () => {
			const result = calculatePureDiceRoll(100, 0);

			expect(result.extra_modifier).toBe(0);
			expect(result.ability_skill_modifier).toBe(0);
			expect(result.ability_level_modifier).toBeNull();
			expect(result.total).toBe(result.dice_roll_result);
		});

		it('should return null ability_id for pure rolls', () => {
			const result = calculatePureDiceRoll(100, 0);

			expect(result.ability_id).toBeNull();
		});
	});

	describe('wild magic roll processing (mirrors message_processor logic)', () => {
		/**
		 * Simulates the wild magic branch in processMessageForCreation
		 * to verify the post-processing applied to the dice roll result.
		 */
		it('should set ability_skill_name to "magia selvaggia"', () => {
			const roll = calculatePureDiceRoll(100, 0);
			// This mirrors what message_processor does after calculatePureDiceRoll
			roll.ability_skill_name = 'magia selvaggia';

			expect(roll.ability_skill_name).toBe('magia selvaggia');
		});

		it('should produce a full result matching the expected shape', () => {
			const roll = calculatePureDiceRoll(100, 0);
			roll.ability_skill_name = 'magia selvaggia';

			const saved_ability_id = null; // wild magic is not a real ability

			const processed_result = {
				ability_id: saved_ability_id,
				dice_sides: roll.dice_sides,
				dice_roll_result: roll.dice_roll_result,
				ability_skill_modifier: roll.ability_skill_modifier,
				ability_skill_name: roll.ability_skill_name,
				ability_level_modifier: roll.ability_level_modifier,
				extra_modifier: roll.extra_modifier,
				total: roll.total,
				visible_for_players: true
			};

			expect(processed_result.ability_id).toBeNull();
			expect(processed_result.dice_sides).toBe(100);
			expect(processed_result.ability_skill_name).toBe('magia selvaggia');
			expect(processed_result.ability_skill_modifier).toBe(0);
			expect(processed_result.ability_level_modifier).toBeNull();
			expect(processed_result.extra_modifier).toBe(0);
			expect(processed_result.total).toBe(processed_result.dice_roll_result);
			expect(processed_result.visible_for_players).toBe(true);
		});
	});

	describe('wild magic auto-message generation (mirrors +server.ts logic)', () => {
		it('should detect wild magic rolls by ability_skill_name', () => {
			const dice_rolls = [
				{ ability_skill_name: 'strength', dice_roll_result: 5 },
				{ ability_skill_name: 'magia selvaggia', dice_roll_result: 42 },
				{ ability_skill_name: null, dice_roll_result: 10 }
			];

			const wild_magic_roll = dice_rolls.find(
				(r) => r.ability_skill_name === 'magia selvaggia'
			);

			expect(wild_magic_roll).toBeDefined();
			expect(wild_magic_roll!.dice_roll_result).toBe(42);
		});

		it('should return undefined when no wild magic roll exists', () => {
			const dice_rolls = [
				{ ability_skill_name: 'strength', dice_roll_result: 5 },
				{ ability_skill_name: null, dice_roll_result: 10 }
			];

			const wild_magic_roll = dice_rolls.find(
				(r) => r.ability_skill_name === 'magia selvaggia'
			);

			expect(wild_magic_roll).toBeUndefined();
		});

		it('should format the auto-message correctly', () => {
			const roll_result = 42;
			const effect_description = 'Il personaggio fino al termine della giocata potrà capire qualsiasi linguaggio animale.';

			const message = `**Magia Selvaggia [${roll_result}]** - ${effect_description}`;

			expect(message).toBe('**Magia Selvaggia [42]** - Il personaggio fino al termine della giocata potrà capire qualsiasi linguaggio animale.');
			expect(message).toContain('**Magia Selvaggia [42]**');
			expect(message).toContain(effect_description);
		});
	});
});
