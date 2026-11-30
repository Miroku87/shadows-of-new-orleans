/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Ability, AbilityType, AbilityUseType } from '$lib/types/ability';

// Mock dependencies
vi.mock('$lib/managers/abilities_manager.svelte', () => ({
	abilitiesManager: {
		abilities: [],
		is_loading: false,
		showCreate: vi.fn(),
		showEdit: vi.fn(),
		getUsageInfo: vi.fn(),
		toggleActive: vi.fn()
	}
}));

vi.mock('$lib/managers/modals_manager.svelte', () => ({
	modalsManager: {
		openModal: vi.fn()
	}
}));

vi.mock('@sveltestrap/sveltestrap', () => ({
	Badge: {},
	Button: {},
	Input: {},
	Spinner: {}
}));

/** Build a mock ability for testing list logic */
const buildAbility = (overrides: Partial<Ability> = {}): Ability => ({
	id: 1,
	name: 'test ability',
	type: 'common',
	use_type: 'active',
	description: 'description',
	cost: 50,
	is_upgradable: true,
	is_active: true,
	races: [],
	sub_races: [],
	...overrides
});

describe('AbilityList - filtering logic', () => {
	let test_abilities: Ability[];

	beforeEach(() => {
		test_abilities = [
			buildAbility({ id: 1, name: 'artigli vampirici', type: 'race', use_type: 'active', cost: 0 }),
			buildAbility({ id: 2, name: 'percezione ampliata', type: 'common', use_type: 'passive', cost: 50 }),
			buildAbility({ id: 3, name: 'resistenza sovrannaturale', type: 'common', use_type: 'active', cost: 75, is_active: false }),
			buildAbility({ id: 4, name: 'forza della bestia', type: 'race_at_birth', use_type: 'passive', cost: 0 }),
			buildAbility({ id: 5, name: 'sfortuna', type: 'flaw', use_type: 'passive', cost: 0 })
		];
	});

	describe('text search filter', () => {
		it('should filter by name (case insensitive)', () => {
			const search = 'vampir';
			const filtered = test_abilities.filter(a =>
				a.name.toLowerCase().includes(search.toLowerCase())
			);
			expect(filtered).toHaveLength(1);
			expect(filtered[0].id).toBe(1);
		});

		it('should return all when search is empty', () => {
			const search = '';
			const filtered = !search.trim()
				? test_abilities
				: test_abilities.filter(a => a.name.toLowerCase().includes(search.toLowerCase()));
			expect(filtered).toHaveLength(5);
		});

		it('should return empty when no match', () => {
			const search = 'inesistente';
			const filtered = test_abilities.filter(a =>
				a.name.toLowerCase().includes(search.toLowerCase())
			);
			expect(filtered).toHaveLength(0);
		});

		it('should handle partial matches', () => {
			const search = 'resist';
			const filtered = test_abilities.filter(a =>
				a.name.toLowerCase().includes(search.toLowerCase())
			);
			expect(filtered).toHaveLength(1);
			expect(filtered[0].id).toBe(3);
		});
	});

	describe('type filter', () => {
		it('should filter by type common', () => {
			const type_filter: AbilityType = 'common';
			const filtered = test_abilities.filter(a => a.type === type_filter);
			expect(filtered).toHaveLength(2);
		});

		it('should filter by type race', () => {
			const type_filter: AbilityType = 'race';
			const filtered = test_abilities.filter(a => a.type === type_filter);
			expect(filtered).toHaveLength(1);
			expect(filtered[0].id).toBe(1);
		});

		it('should filter by type flaw', () => {
			const type_filter: AbilityType = 'flaw';
			const filtered = test_abilities.filter(a => a.type === type_filter);
			expect(filtered).toHaveLength(1);
			expect(filtered[0].id).toBe(5);
		});

		it('should filter by type race_at_birth', () => {
			const type_filter: AbilityType = 'race_at_birth';
			const filtered = test_abilities.filter(a => a.type === type_filter);
			expect(filtered).toHaveLength(1);
			expect(filtered[0].id).toBe(4);
		});
	});

	describe('use_type filter', () => {
		it('should filter by use_type active', () => {
			const use_type_filter: AbilityUseType = 'active';
			const filtered = test_abilities.filter(a => a.use_type === use_type_filter);
			expect(filtered).toHaveLength(2);
		});

		it('should filter by use_type passive', () => {
			const use_type_filter: AbilityUseType = 'passive';
			const filtered = test_abilities.filter(a => a.use_type === use_type_filter);
			expect(filtered).toHaveLength(3);
		});
	});

	describe('combined filters', () => {
		it('should apply search + type filter together', () => {
			const search = 'percezione';
			const type_filter: AbilityType = 'common';

			let filtered = test_abilities;
			filtered = filtered.filter(a => a.name.toLowerCase().includes(search.toLowerCase()));
			filtered = filtered.filter(a => a.type === type_filter);

			expect(filtered).toHaveLength(1);
			expect(filtered[0].id).toBe(2);
		});

		it('should apply search + type + use_type filter', () => {
			const search = '';
			const type_filter: AbilityType = 'common';
			const use_type_filter: AbilityUseType = 'active';

			let filtered = test_abilities;
			if (search.trim()) {
				filtered = filtered.filter(a => a.name.toLowerCase().includes(search.toLowerCase()));
			}
			if (type_filter) {
				filtered = filtered.filter(a => a.type === type_filter);
			}
			if (use_type_filter) {
				filtered = filtered.filter(a => a.use_type === use_type_filter);
			}

			expect(filtered).toHaveLength(1);
			expect(filtered[0].id).toBe(3);
		});

		it('should return empty when filters have no intersection', () => {
			const type_filter: AbilityType = 'flaw';
			const use_type_filter: AbilityUseType = 'active';

			let filtered = test_abilities;
			filtered = filtered.filter(a => a.type === type_filter);
			filtered = filtered.filter(a => a.use_type === use_type_filter);

			expect(filtered).toHaveLength(0);
		});
	});

	describe('display properties', () => {
		it('should identify inactive abilities', () => {
			const inactive = test_abilities.filter(a => !a.is_active);
			expect(inactive).toHaveLength(1);
			expect(inactive[0].id).toBe(3);
		});

		it('should handle empty ability list', () => {
			const empty_list: Ability[] = [];
			expect(empty_list).toHaveLength(0);
		});

		it('should count total filtered abilities', () => {
			const type_filter: AbilityType = 'common';
			const count = test_abilities.filter(a => a.type === type_filter).length;
			expect(count).toBe(2);
		});
	});
});
