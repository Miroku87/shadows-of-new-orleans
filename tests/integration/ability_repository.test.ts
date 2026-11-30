import { describe, it, expect, beforeEach } from 'vitest';
import { AbilityRepository } from '$lib/database/repositories/ability_repository';

describe('AbilityRepository', () => {
	let repository: AbilityRepository;

	beforeEach(() => {
		repository = new AbilityRepository();
	});

	describe('getRaces', () => {
		it('should return an array of distinct races', async () => {
			const races = await repository.getRaces();

			expect(Array.isArray(races)).toBe(true);
			expect(races.every(race => typeof race === 'string')).toBe(true);
		});

		it('should return distinct values without duplicates', async () => {
			const races = await repository.getRaces();
			const unique_races = [...new Set(races)];

			expect(races.length).toBe(unique_races.length);
		});
	});

	describe('getSubRaces', () => {
		it('should return an array of distinct sub races', async () => {
			const sub_races = await repository.getSubRaces();

			expect(Array.isArray(sub_races)).toBe(true);
			expect(sub_races.every(sub_race => typeof sub_race === 'string')).toBe(true);
		});

		it('should return distinct values without duplicates', async () => {
			const sub_races = await repository.getSubRaces();
			const unique_sub_races = [...new Set(sub_races)];

			expect(sub_races.length).toBe(unique_sub_races.length);
		});
	});

	describe('getAbilities', () => {
		it('should filter abilities with type: common', async () => {
			const abilities_by_type = await repository.getAbilities({
				type: 'common'
			});

			const abilities = abilities_by_type.common;
			expect(Array.isArray(abilities)).toBe(true);
			abilities.forEach(ability => {
				expect(ability.type).toBe('common');
			});

			expect(abilities.length).toBeGreaterThanOrEqual(0);
		});

		it('should filter abilities with type: race', async () => {
			const abilities_by_type = await repository.getAbilities({
				type: 'race'
			});

			const abilities = abilities_by_type.race;
			expect(Array.isArray(abilities)).toBe(true);
			abilities.forEach(ability => {
				expect(ability.type).toBe('race');
			});
		});

		it('should filter abilities with type: race_at_birth', async () => {
			const abilities_by_type = await repository.getAbilities({ type: 'race_at_birth' });

			const abilities = abilities_by_type.race_at_birth;
			expect(Array.isArray(abilities)).toBe(true);
			abilities.forEach(ability => {
				expect(ability.type).toBe('race_at_birth');
			});
		});

		it('should return empty arrays when no results match filters', async () => {
			// Test with a cost filter that should return no results
			const abilities_by_type = await repository.getAbilities({
				cost_min: 999999 // Very high cost that no ability should have
			});

			expect(abilities_by_type.common.length).toBe(0);
			expect(abilities_by_type.race.length).toBe(0);
			expect(abilities_by_type.race_at_birth.length).toBe(0);
			expect(abilities_by_type.flaws.length).toBe(0);
		});

		it('should handle pagination correctly', async () => {
			const abilities_by_type_page_1 = await repository.getAbilities({ limit: 5, offset: 0 });
			const abilities_by_type_page_2 = await repository.getAbilities({ limit: 5, offset: 5 });

			// Flatten all abilities from both pages
			const abilities_page_1 = [
				...abilities_by_type_page_1.common,
				...abilities_by_type_page_1.race,
				...abilities_by_type_page_1.race_at_birth,
				...abilities_by_type_page_1.flaws
			];
			const abilities_page_2 = [
				...abilities_by_type_page_2.common,
				...abilities_by_type_page_2.race,
				...abilities_by_type_page_2.race_at_birth,
				...abilities_by_type_page_2.flaws
			];

			expect(abilities_page_1.length).toBeLessThanOrEqual(5);
			expect(abilities_page_2.length).toBeLessThanOrEqual(5);

			// Only check for no overlap if both pages have results
			if (abilities_page_1.length > 0 && abilities_page_2.length > 0) {
				const page_1_names = abilities_page_1.map(a => a.name);
				const page_2_names = abilities_page_2.map(a => a.name);
				const overlap = page_1_names.filter(name => page_2_names.includes(name));

				expect(overlap.length).toBe(0);
			}
		});
	});

	describe('getCommonAbilities', () => {
		it('should return common abilities', async () => {
			const abilities_by_type = await repository.getCommonAbilities();

			const abilities = abilities_by_type.common;
			expect(Array.isArray(abilities)).toBe(true);
			abilities.forEach(ability => {
				expect(ability.type).toBe('common');
			});
		});

		it('should respect pagination options', async () => {
			const abilities_by_type = await repository.getCommonAbilities({
				limit: 2,
				offset: 0
			});

			const abilities = abilities_by_type.common;
			expect(Array.isArray(abilities)).toBe(true);
			expect(abilities.length).toBeLessThanOrEqual(2);
		});

		it('should respect search filter', async () => {
			const abilities_by_type = await repository.getCommonAbilities({
				search: 'test_nonexistent_ability'
			});

			const abilities = abilities_by_type.common;
			expect(Array.isArray(abilities)).toBe(true);
			expect(abilities.length).toBe(0);
		});
	});

	describe('getRaceAbilities', () => {
		it('should return abilities that have race restrictions', async () => {
			const abilities = await repository.getRaceAbilities();

			expect(Array.isArray(abilities)).toBe(true);
			abilities.forEach(ability => {
				expect(ability.type).toBe('race');
			});
		});
	});

	describe('getAbilitiesForRace', () => {
		it('should return abilities for a specific race', async () => {
			const abilities = await repository.getAbilitiesForRace('vampiro');

			expect(Array.isArray(abilities)).toBe(true);
			abilities.forEach(ability => {
				// Should be either universal or have vampiro race restriction
				const hasVampiroRestriction = ability.races.includes('vampiro');
				const isUniversal = ability.races.length === 0 && ability.sub_races.length === 0;
				expect(hasVampiroRestriction || isUniversal).toBe(true);
			});
		});

		it('should return abilities for race and sub_race combination', async () => {
			const abilities = await repository.getAbilitiesForRace('vampiro', 'incubo');

			expect(Array.isArray(abilities)).toBe(true);
			abilities.forEach(ability => {
				// Should be either universal, have vampiro restriction, or have incubo restriction
				const hasVampiroRestriction = ability.races.includes('vampiro');
				const hasIncuboRestriction = ability.sub_races.includes('incubo');
				const isUniversal = ability.races.length === 0 && ability.sub_races.length === 0;
				expect(hasVampiroRestriction || hasIncuboRestriction || isUniversal).toBe(true);
			});
		});

		it('should handle nonexistent race gracefully', async () => {
			const abilities = await repository.getAbilitiesForRace('nonexistent_race');

			expect(Array.isArray(abilities)).toBe(true);
			// Should only return universal abilities for nonexistent races
			abilities.forEach(ability => {
				expect(ability.races.length).toBe(0);
				expect(ability.sub_races.length).toBe(0);
			});
		});

		it('should respect additional filter options', async () => {
			const abilities = await repository.getAbilitiesForRace('vampiro', undefined, {
				type: 'race',
				limit: 5
			});

			expect(Array.isArray(abilities)).toBe(true);
			expect(abilities.length).toBeLessThanOrEqual(5);
			abilities.forEach(ability => {
				expect(['race', 'race_at_birth']).toContain(ability.type);
			});
		});
	});
});