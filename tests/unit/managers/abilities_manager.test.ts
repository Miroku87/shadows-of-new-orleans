/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import type { Ability, AbilitiesByType, CreateAbilityPayload, UpdateAbilityPayload, AbilityUsageInfo } from '$lib/types/ability';

// Mock toasts manager
const mock_show_toast = vi.fn();
vi.mock('$lib/managers/toasts_manager.svelte', () => ({
	toastsManager: {
		showToast: (...args: unknown[]) => mock_show_toast(...args)
	}
}));

// Mock abilities util
vi.mock('$lib/utils/abilities', () => ({
	characterAbilitiesToArray: (data: AbilitiesByType): Ability[] =>
		[...data.common, ...data.race, ...data.race_at_birth, ...data.flaws]
}));

import { abilitiesManager } from '$lib/managers/abilities_manager.svelte';

/** Build a mock Ability object */
const buildMockAbility = (overrides: Partial<Ability> = {}): Ability => ({
	id: 1,
	name: 'test ability',
	type: 'common',
	use_type: 'active',
	description: 'A test ability',
	cost: 50,
	is_upgradable: true,
	is_active: true,
	races: ['vampiro'],
	sub_races: [],
	...overrides
});

/** Build a mock AbilitiesByType response */
const buildMockAbilitiesByType = (abilities: Ability[] = []): AbilitiesByType => ({
	common: abilities.filter(a => a.type === 'common'),
	race: abilities.filter(a => a.type === 'race'),
	race_at_birth: abilities.filter(a => a.type === 'race_at_birth'),
	flaws: abilities.filter(a => a.type === 'flaw')
});

describe('AbilitiesManager', () => {
	let fetch_mock: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		// Reset manager state
		abilitiesManager.reset();
		mock_show_toast.mockClear();

		// Setup global fetch mock
		fetch_mock = vi.fn();
		global.fetch = fetch_mock;
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	describe('singleton pattern', () => {
		it('should return the same instance', () => {
			const instance1 = abilitiesManager;
			const instance2 = abilitiesManager;
			expect(instance1).toBe(instance2);
		});
	});

	describe('initial state', () => {
		it('should start with empty abilities', () => {
			expect(abilitiesManager.abilities).toEqual([]);
		});

		it('should start with no selected ability', () => {
			expect(abilitiesManager.selected_ability).toBeNull();
		});

		it('should start with list view', () => {
			expect(abilitiesManager.current_view).toBe('list');
		});

		it('should start not loading', () => {
			expect(abilitiesManager.is_loading).toBe(false);
		});

		it('should start with empty filter', () => {
			expect(abilitiesManager.filter).toEqual({});
		});
	});

	describe('fetchAbilities', () => {
		it('should fetch abilities and flatten the response', async () => {
			const mock_abilities = [
				buildMockAbility({ id: 1, name: 'ability one' }),
				buildMockAbility({ id: 2, name: 'ability two', type: 'race' })
			];
			const mock_response = buildMockAbilitiesByType(mock_abilities);

			fetch_mock.mockResolvedValueOnce({
				ok: true,
				json: () => Promise.resolve(mock_response)
			});

			await abilitiesManager.fetchAbilities();

			expect(fetch_mock).toHaveBeenCalledTimes(1);
			const call_url = fetch_mock.mock.calls[0][0] as string;
			expect(call_url).toContain('/api/abilities');
			expect(call_url).toContain('include_inactive=true');
			expect(abilitiesManager.abilities).toHaveLength(2);
			expect(abilitiesManager.is_loading).toBe(false);
		});

		it('should apply filters to the request URL', async () => {
			const mock_response = buildMockAbilitiesByType([]);
			fetch_mock.mockResolvedValueOnce({
				ok: true,
				json: () => Promise.resolve(mock_response)
			});

			abilitiesManager.setFilter({ type: 'common', search: 'test' });
			await abilitiesManager.fetchAbilities();

			const call_url = fetch_mock.mock.calls[0][0] as string;
			expect(call_url).toContain('type=common');
			expect(call_url).toContain('search=test');
		});

		it('should show error toast on fetch failure', async () => {
			fetch_mock.mockResolvedValueOnce({
				ok: false,
				status: 500
			});

			await abilitiesManager.fetchAbilities();

			expect(mock_show_toast).toHaveBeenCalledWith(
				expect.any(String),
				'error'
			);
			expect(abilitiesManager.is_loading).toBe(false);
		});

		it('should show error toast on network error', async () => {
			fetch_mock.mockRejectedValueOnce(new Error('Network error'));

			await abilitiesManager.fetchAbilities();

			expect(mock_show_toast).toHaveBeenCalledWith(
				expect.any(String),
				'error'
			);
			expect(abilitiesManager.is_loading).toBe(false);
		});
	});

	describe('createAbility', () => {
		const mock_payload: CreateAbilityPayload = {
			name: 'New Ability',
			type: 'common',
			use_type: 'active',
			description: 'Description',
			cost: 50,
			is_upgradable: true,
			races: [],
			sub_races: [],
			skills_modified: []
		};

		it('should send POST request with payload', async () => {
			const created_ability = buildMockAbility({ id: 99, name: 'New Ability' });
			fetch_mock
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(created_ability)
				})
				// fetchAbilities is called after successful create
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(buildMockAbilitiesByType([created_ability]))
				});

			const result = await abilitiesManager.createAbility(mock_payload);

			expect(result).toBe(true);
			expect(fetch_mock.mock.calls[0][0]).toBe('/api/abilities');
			expect(fetch_mock.mock.calls[0][1]).toEqual({
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(mock_payload)
			});
		});

		it('should show success toast and return to list on success', async () => {
			fetch_mock
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(buildMockAbility())
				})
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(buildMockAbilitiesByType([]))
				});

			await abilitiesManager.createAbility(mock_payload);

			expect(mock_show_toast).toHaveBeenCalledWith(
				expect.stringContaining('successo'),
				'success'
			);
			expect(abilitiesManager.current_view).toBe('list');
		});

		it('should show error toast and return false on API error', async () => {
			fetch_mock.mockResolvedValueOnce({
				ok: false,
				json: () => Promise.resolve({ message: 'Nome duplicato' })
			});

			const result = await abilitiesManager.createAbility(mock_payload);

			expect(result).toBe(false);
			expect(mock_show_toast).toHaveBeenCalledWith('Nome duplicato', 'error');
		});

		it('should set is_loading to false after completion', async () => {
			fetch_mock.mockResolvedValueOnce({
				ok: false,
				json: () => Promise.resolve({ message: 'Error' })
			});

			await abilitiesManager.createAbility(mock_payload);

			expect(abilitiesManager.is_loading).toBe(false);
		});
	});

	describe('updateAbility', () => {
		const mock_update: UpdateAbilityPayload = {
			name: 'Updated Name',
			cost: 75
		};

		it('should send PUT request with payload', async () => {
			const updated_ability = buildMockAbility({ id: 5, name: 'Updated Name', cost: 75 });
			fetch_mock
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(updated_ability)
				})
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(buildMockAbilitiesByType([updated_ability]))
				});

			const result = await abilitiesManager.updateAbility(5, mock_update);

			expect(result).toBe(true);
			expect(fetch_mock.mock.calls[0][0]).toBe('/api/abilities/5');
			expect(fetch_mock.mock.calls[0][1]).toEqual({
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(mock_update)
			});
		});

		it('should show success toast and reset view on success', async () => {
			fetch_mock
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(buildMockAbility())
				})
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(buildMockAbilitiesByType([]))
				});

			await abilitiesManager.updateAbility(1, mock_update);

			expect(mock_show_toast).toHaveBeenCalledWith(
				expect.stringContaining('successo'),
				'success'
			);
			expect(abilitiesManager.current_view).toBe('list');
			expect(abilitiesManager.selected_ability).toBeNull();
		});

		it('should return false on API error', async () => {
			fetch_mock.mockResolvedValueOnce({
				ok: false,
				json: () => Promise.resolve({ message: 'Not found' })
			});

			const result = await abilitiesManager.updateAbility(999, mock_update);

			expect(result).toBe(false);
			expect(mock_show_toast).toHaveBeenCalledWith('Not found', 'error');
		});
	});

	describe('toggleActive', () => {
		it('should send PATCH request with is_active boolean', async () => {
			fetch_mock
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(buildMockAbility({ is_active: false }))
				})
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(buildMockAbilitiesByType([]))
				});

			const result = await abilitiesManager.toggleActive(1, false);

			expect(result).toBe(true);
			expect(fetch_mock.mock.calls[0][0]).toBe('/api/abilities/1');
			expect(fetch_mock.mock.calls[0][1]).toEqual({
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ is_active: false })
			});
		});

		it('should show success toast with "disattivata" when deactivating', async () => {
			fetch_mock
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(buildMockAbility({ is_active: false }))
				})
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(buildMockAbilitiesByType([]))
				});

			await abilitiesManager.toggleActive(1, false);

			expect(mock_show_toast).toHaveBeenCalledWith(
				expect.stringContaining('disattivata'),
				'success'
			);
		});

		it('should show success toast with "attivata" when activating', async () => {
			fetch_mock
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(buildMockAbility({ is_active: true }))
				})
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(buildMockAbilitiesByType([]))
				});

			await abilitiesManager.toggleActive(1, true);

			expect(mock_show_toast).toHaveBeenCalledWith(
				expect.stringContaining('attivata'),
				'success'
			);
		});

		it('should return false on error', async () => {
			fetch_mock.mockResolvedValueOnce({
				ok: false,
				json: () => Promise.resolve({ message: 'Error' })
			});

			const result = await abilitiesManager.toggleActive(1, false);

			expect(result).toBe(false);
		});
	});

	describe('getUsageInfo', () => {
		it('should fetch usage info for an ability', async () => {
			const mock_usage: AbilityUsageInfo = {
				character_count: 3,
				character_names: ['Alice', 'Bob', 'Charlie']
			};

			fetch_mock.mockResolvedValueOnce({
				ok: true,
				json: () => Promise.resolve(mock_usage)
			});

			const result = await abilitiesManager.getUsageInfo(42);

			expect(result).toEqual(mock_usage);
			expect(fetch_mock.mock.calls[0][0]).toBe('/api/abilities/42/usage');
		});

		it('should return null on error', async () => {
			fetch_mock.mockResolvedValueOnce({
				ok: false,
				status: 500
			});

			const result = await abilitiesManager.getUsageInfo(42);

			expect(result).toBeNull();
			expect(mock_show_toast).toHaveBeenCalledWith(
				expect.any(String),
				'error'
			);
		});

		it('should return null on network error', async () => {
			fetch_mock.mockRejectedValueOnce(new Error('Network error'));

			const result = await abilitiesManager.getUsageInfo(1);

			expect(result).toBeNull();
		});
	});

	describe('navigation methods', () => {
		it('showList should set current_view to list and clear selected ability', () => {
			abilitiesManager.showEdit(buildMockAbility());
			expect(abilitiesManager.current_view).toBe('edit');
			expect(abilitiesManager.selected_ability).not.toBeNull();

			abilitiesManager.showList();

			expect(abilitiesManager.current_view).toBe('list');
			expect(abilitiesManager.selected_ability).toBeNull();
		});

		it('showCreate should set current_view to create and clear selected ability', () => {
			abilitiesManager.showCreate();

			expect(abilitiesManager.current_view).toBe('create');
			expect(abilitiesManager.selected_ability).toBeNull();
		});

		it('showEdit should set current_view to edit and set selected ability', () => {
			const ability = buildMockAbility({ id: 7, name: 'Test' });
			abilitiesManager.showEdit(ability);

			expect(abilitiesManager.current_view).toBe('edit');
			expect(abilitiesManager.selected_ability).toEqual(ability);
		});
	});

	describe('selectAbility', () => {
		it('should set the selected ability', () => {
			const ability = buildMockAbility({ id: 5 });
			abilitiesManager.selectAbility(ability);
			expect(abilitiesManager.selected_ability).toEqual(ability);
		});

		it('should clear the selected ability with null', () => {
			abilitiesManager.selectAbility(buildMockAbility());
			abilitiesManager.selectAbility(null);
			expect(abilitiesManager.selected_ability).toBeNull();
		});
	});

	describe('setFilter', () => {
		it('should update the filter', () => {
			abilitiesManager.setFilter({ type: 'race', search: 'vampiro' });
			expect(abilitiesManager.filter).toEqual({ type: 'race', search: 'vampiro' });
		});

		it('should replace the entire filter', () => {
			abilitiesManager.setFilter({ type: 'common' });
			abilitiesManager.setFilter({ search: 'test' });
			expect(abilitiesManager.filter).toEqual({ search: 'test' });
		});
	});

	describe('reset', () => {
		it('should reset all state to initial values', () => {
			// Dirty the state
			abilitiesManager.showEdit(buildMockAbility());
			abilitiesManager.setFilter({ type: 'common' });

			abilitiesManager.reset();

			expect(abilitiesManager.current_view).toBe('list');
			expect(abilitiesManager.selected_ability).toBeNull();
			expect(abilitiesManager.filter).toEqual({});
			expect(abilitiesManager.abilities).toEqual([]);
		});
	});
});
