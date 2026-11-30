/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import type { Ability, AbilityType, AbilityUseType, CreateAbilityPayload } from '$lib/types/ability';

// Mock dependencies
vi.mock('$lib/managers/abilities_manager.svelte', () => ({
	abilitiesManager: {
		createAbility: vi.fn(),
		updateAbility: vi.fn(),
		showList: vi.fn()
	}
}));

vi.mock('@sveltestrap/sveltestrap', () => ({
	Button: {},
	Input: {},
	Spinner: {}
}));

/** Build a mock Ability for edit mode */
const buildEditAbility = (overrides: Partial<Ability> = {}): Ability => ({
	id: 10,
	name: 'existing ability',
	type: 'common',
	use_type: 'active',
	description: 'Existing description',
	cost: 50,
	is_upgradable: true,
	is_active: true,
	races: ['vampiro'],
	sub_races: ['incubo'],
	skills_modified: ['strength'],
	duration: { turns: 3, hours: 0, type: 'combat' },
	requirements: {
		skills: [{ skill: 'dexterity', min_value: 3 }],
		abilities: ['4 vampiro abilities']
	},
	...overrides
});

describe('AbilityForm - payload building logic', () => {
	describe('buildPayload for create mode', () => {
		it('should build a valid create payload from form values', () => {
			const form_values = {
				name: ' New Ability ',
				type: 'common' as AbilityType,
				use_type: 'active' as AbilityUseType,
				description: ' A new ability description ',
				cost: 50,
				is_upgradable: true,
				duration_turns: 2,
				duration_hours: 0,
				duration_type: 'combat' as const,
				selected_races: ['vampiro', 'shifter'],
				selected_sub_races: ['lupo'],
				selected_skills: ['strength', 'dexterity'],
				skill_requirements: [{ skill: 'intelligence', min_value: 3 }],
				ability_requirements: [{ count: 4, race: 'vampiro' }]
			};

			// Replicate buildPayload logic
			const show_skills_modified =
				form_values.type === 'common' &&
				form_values.is_upgradable &&
				form_values.use_type === 'active';

			const payload: CreateAbilityPayload = {
				name: form_values.name.trim(),
				type: form_values.type,
				use_type: form_values.use_type,
				description: form_values.description.trim(),
				cost: form_values.cost,
				is_upgradable: form_values.is_upgradable,
				races: form_values.selected_races,
				sub_races: form_values.selected_sub_races,
				skills_modified: show_skills_modified ? form_values.selected_skills : [],
				duration_turns: form_values.duration_turns,
				duration_hours: form_values.duration_hours,
				duration_type: form_values.duration_type
			};

			if (form_values.skill_requirements.length > 0 || form_values.ability_requirements.length > 0) {
				payload.requirements = {};
				if (form_values.skill_requirements.length > 0) {
					payload.requirements.skills = form_values.skill_requirements;
				}
				if (form_values.ability_requirements.length > 0) {
					payload.requirements.abilities = form_values.ability_requirements.map(
						r => `${r.count} ${r.race} abilities`
					);
				}
			}

			expect(payload.name).toBe('New Ability');
			expect(payload.description).toBe('A new ability description');
			expect(payload.races).toEqual(['vampiro', 'shifter']);
			expect(payload.skills_modified).toEqual(['strength', 'dexterity']);
			expect(payload.requirements?.skills).toEqual([{ skill: 'intelligence', min_value: 3 }]);
			expect(payload.requirements?.abilities).toEqual(['4 vampiro abilities']);
		});

		it('should not include skills_modified when type is not common', () => {
			const type = 'race' as AbilityType;
			const is_upgradable = true;
			const use_type = 'active' as AbilityUseType;

			const show_skills_modified = type === 'common' && is_upgradable && use_type === 'active';
			expect(show_skills_modified).toBe(false);
		});

		it('should not include skills_modified when is_upgradable is false', () => {
			const type = 'common' as AbilityType;
			const is_upgradable = false;
			const use_type = 'active' as AbilityUseType;

			const show_skills_modified = type === 'common' && is_upgradable && use_type === 'active';
			expect(show_skills_modified).toBe(false);
		});

		it('should not include skills_modified when use_type is passive', () => {
			const type = 'common' as AbilityType;
			const is_upgradable = true;
			const use_type = 'passive' as AbilityUseType;

			const show_skills_modified = type === 'common' && is_upgradable && use_type === 'active';
			expect(show_skills_modified).toBe(false);
		});

		it('should include skills_modified when type=common, is_upgradable=true, use_type=active', () => {
			const type = 'common' as AbilityType;
			const is_upgradable = true;
			const use_type = 'active' as AbilityUseType;

			const show_skills_modified = type === 'common' && is_upgradable && use_type === 'active';
			expect(show_skills_modified).toBe(true);
		});

		it('should build empty requirements when no requirements are set', () => {
			const skill_requirements: Array<{ skill: string; min_value: number }> = [];
			const ability_requirements: Array<{ count: number; race: string }> = [];

			const has_reqs = skill_requirements.length > 0 || ability_requirements.length > 0;
			expect(has_reqs).toBe(false);
		});

		it('should format ability requirements as "N race abilities" strings', () => {
			const ability_requirements = [
				{ count: 4, race: 'vampiro' },
				{ count: 3, race: 'shifter' }
			];

			const formatted = ability_requirements.map(r => `${r.count} ${r.race} abilities`);
			expect(formatted).toEqual(['4 vampiro abilities', '3 shifter abilities']);
		});
	});

	describe('parseAbilityRequirements', () => {
		/** Replicate the component's parsing function */
		const parseAbilityRequirements = (reqs?: string[]): Array<{ count: number; race: string }> => {
			if (!reqs || reqs.length === 0) return [];
			return reqs.map(req => {
				const parts = req.split(' ');
				const count = parseInt(parts[0]) || 1;
				const race = parts[1] || 'vampiro';
				return { count, race };
			});
		};

		it('should parse standard format "N race abilities"', () => {
			const result = parseAbilityRequirements(['4 vampiro abilities']);
			expect(result).toEqual([{ count: 4, race: 'vampiro' }]);
		});

		it('should parse multiple requirements', () => {
			const result = parseAbilityRequirements([
				'4 vampiro abilities',
				'3 shifter abilities'
			]);
			expect(result).toHaveLength(2);
			expect(result[0]).toEqual({ count: 4, race: 'vampiro' });
			expect(result[1]).toEqual({ count: 3, race: 'shifter' });
		});

		it('should return empty array for undefined input', () => {
			const result = parseAbilityRequirements(undefined);
			expect(result).toEqual([]);
		});

		it('should return empty array for empty input', () => {
			const result = parseAbilityRequirements([]);
			expect(result).toEqual([]);
		});

		it('should default count to 1 when not parseable', () => {
			const result = parseAbilityRequirements(['abc vampiro abilities']);
			expect(result[0].count).toBe(1);
		});

		it('should default race to vampiro when missing', () => {
			const result = parseAbilityRequirements(['4']);
			expect(result[0].race).toBe('vampiro');
		});
	});

	describe('edit mode initialization', () => {
		it('should extract initial values from an existing ability', () => {
			const ability = buildEditAbility();

			// Replicate how the form initializes from an ability
			const name = ability.name ?? '';
			const type = ability.type ?? 'common';
			const use_type = ability.use_type ?? 'active';
			const description = ability.description ?? '';
			const cost = ability.cost ?? 0;
			const is_upgradable = ability.is_upgradable ?? true;
			const duration_turns = ability.duration?.turns ?? 0;
			const duration_hours = ability.duration?.hours ?? 0;
			const duration_type = ability.duration?.type ?? 'combat';
			const selected_races = ability.races ? [...ability.races] : [];
			const selected_sub_races = ability.sub_races ? [...ability.sub_races] : [];
			const selected_skills = ability.skills_modified ? [...ability.skills_modified] : [];

			expect(name).toBe('existing ability');
			expect(type).toBe('common');
			expect(use_type).toBe('active');
			expect(description).toBe('Existing description');
			expect(cost).toBe(50);
			expect(is_upgradable).toBe(true);
			expect(duration_turns).toBe(3);
			expect(duration_hours).toBe(0);
			expect(duration_type).toBe('combat');
			expect(selected_races).toEqual(['vampiro']);
			expect(selected_sub_races).toEqual(['incubo']);
			expect(selected_skills).toEqual(['strength']);
		});

		it('should extract requirements from an existing ability', () => {
			const ability = buildEditAbility();
			const skill_reqs = ability.requirements?.skills
				? ability.requirements.skills.map(r => ({ ...r }))
				: [];
			expect(skill_reqs).toEqual([{ skill: 'dexterity', min_value: 3 }]);
		});

		it('should handle ability with no requirements', () => {
			const ability = buildEditAbility({ requirements: undefined });
			const skill_reqs = ability.requirements?.skills
				? ability.requirements.skills.map(r => ({ ...r }))
				: [];
			expect(skill_reqs).toEqual([]);
		});

		it('should handle null ability in create mode', () => {
			// Simulate null coming from a prop (not a literal assignment)
			const getAbility = (): Ability | null => null;
			const ability = getAbility();
			const name = ability?.name ?? '';
			const type = ability?.type ?? 'common';
			const cost = ability?.cost ?? 0;

			expect(name).toBe('');
			expect(type).toBe('common');
			expect(cost).toBe(0);
		});
	});

	describe('button types inside form', () => {
		/**
		 * Buttons inside a <form> default to type="submit".
		 * Non-submit buttons (add/remove requirement, cancel) MUST have type="button"
		 * to prevent unintended form submission.
		 */

		/** Simulate what happens when a button without type="button" is clicked inside a form */
		const simulateButtonClick = (button_type: string | undefined): 'submit' | 'click' => {
			// HTML spec: button default type is "submit" when inside a form
			const effective_type = button_type ?? 'submit';
			return effective_type === 'submit' ? 'submit' : 'click';
		};

		it('should trigger form submit when button has no explicit type', () => {
			const result = simulateButtonClick(undefined);
			expect(result).toBe('submit');
		});

		it('should NOT trigger form submit when button has type="button"', () => {
			const result = simulateButtonClick('button');
			expect(result).toBe('click');
		});

		it('should have type="button" on addSkillRequirement button', async () => {
			const fs = await import('fs');
			const source = fs.readFileSync(
				'src/lib/components/abilities_manager/ability_form.svelte',
				'utf-8'
			);

			// Find the "Aggiungi requisito skill" button and verify it has type="button"
			const add_skill_btn_match = source.match(
				/<Button[^>]*onclick=\{addSkillRequirement\}[^>]*>/
			);
			expect(add_skill_btn_match).not.toBeNull();
			expect(add_skill_btn_match![0]).toContain('type="button"');
		});

		it('should have type="button" on addAbilityRequirement button', async () => {
			const fs = await import('fs');
			const source = fs.readFileSync(
				'src/lib/components/abilities_manager/ability_form.svelte',
				'utf-8'
			);

			// Find the "Aggiungi requisito abilita" button and verify it has type="button"
			const add_ability_btn_match = source.match(
				/<Button[^>]*onclick=\{addAbilityRequirement\}[^>]*>/
			);
			expect(add_ability_btn_match).not.toBeNull();
			expect(add_ability_btn_match![0]).toContain('type="button"');
		});

		it('should have type="button" on removeSkillRequirement buttons', async () => {
			const fs = await import('fs');
			const source = fs.readFileSync(
				'src/lib/components/abilities_manager/ability_form.svelte',
				'utf-8'
			);

			// Find the remove skill requirement button and verify it has type="button"
			const remove_skill_btn_match = source.match(
				/<Button[^>]*onclick=\{[^}]*removeSkillRequirement[^}]*\}[^>]*>/
			);
			expect(remove_skill_btn_match).not.toBeNull();
			expect(remove_skill_btn_match![0]).toContain('type="button"');
		});

		it('should have type="button" on removeAbilityRequirement buttons', async () => {
			const fs = await import('fs');
			const source = fs.readFileSync(
				'src/lib/components/abilities_manager/ability_form.svelte',
				'utf-8'
			);

			// Find the remove ability requirement button and verify it has type="button"
			const remove_ability_btn_match = source.match(
				/<Button[^>]*onclick=\{[^}]*removeAbilityRequirement[^}]*\}[^>]*>/
			);
			expect(remove_ability_btn_match).not.toBeNull();
			expect(remove_ability_btn_match![0]).toContain('type="button"');
		});

		it('should have type="button" on cancel button', async () => {
			const fs = await import('fs');
			const source = fs.readFileSync(
				'src/lib/components/abilities_manager/ability_form.svelte',
				'utf-8'
			);

			// Find the "Annulla" cancel button and verify it has type="button"
			const cancel_btn_match = source.match(
				/<Button[^>]*onclick=\{[^}]*showList[^}]*\}[^>]*>/
			);
			expect(cancel_btn_match).not.toBeNull();
			expect(cancel_btn_match![0]).toContain('type="button"');
		});
	});

	describe('toggle helpers', () => {
		it('should add item to array when not present', () => {
			let selected: string[] = ['vampiro'];
			const race = 'shifter';

			if (!selected.includes(race)) {
				selected = [...selected, race];
			}

			expect(selected).toEqual(['vampiro', 'shifter']);
		});

		it('should remove item from array when present', () => {
			let selected: string[] = ['vampiro', 'shifter'];
			const race = 'vampiro';

			if (selected.includes(race)) {
				selected = selected.filter(r => r !== race);
			}

			expect(selected).toEqual(['shifter']);
		});
	});
});
