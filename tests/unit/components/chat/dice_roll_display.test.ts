/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import DiceRollDisplay from '$lib/components/chat/dice_roll_display.svelte';
import type { DiceRoll } from '$lib/types/chat';
import { characterManager } from '$lib/managers/character_manager.svelte';
import type { PrivateCharacter } from '$lib/types/character';
import type { Location } from '$lib/types/locations';

describe('DiceRollDisplay Component', () => {
	const mock_location: Location = {
		id: 1,
		location_group_id: null,
		handle: 'test-location',
		name: 'Test Location',
		description: 'A test location',
		image_url: null,
		map_x: null,
		map_y: null,
		type: 'public',
		max_message_length: 5000,
		created_at: new Date(),
		updated_at: new Date()
	};

	const base_dice_roll: DiceRoll = {
		id: 1,
		chat_message_id: 1,
		ability_id: null,
		dice_sides: 10,
		dice_roll_result: 8,
		ability_skill_modifier: 0,
		ability_skill_name: null,
		ability_level_modifier: null,
		extra_modifier: 0,
		total: 8,
		status: 'valid',
		visible_for_players: true,
		created_at: new Date()
	};

	const mock_player_character: PrivateCharacter = {
		id: 1,
		name: 'Test Player',
		role: 'player',
		is_master: false,
		is_admin: false,
		race: 'umano',
		sub_race: null,
		networth: 'borghese',
		real_age: 25,
		apparent_age: 25,
		email: 'test@test.com',
		private_background: null,
		private_master_notes: null,
		last_login_at: null,
		last_xp_spent_at: null,
		created_at: new Date(),
		updated_at: new Date(),
		status: 'approved',
		public_background: null,
		hair_color: null,
		eyes_color: null,
		height: null,
		public_master_notes: null,
		experience: 0,
		available_to_play: true,
		skills_set: {
			strength: { value: 0, bonus: 0, total: 0 },
			dexterity: { value: 0, bonus: 0, total: 0 },
			constitution: { value: 0, bonus: 0, total: 0 },
			intelligence: { value: 0, bonus: 0, total: 0 },
			temperament: { value: 0, bonus: 0, total: 0 },
			charisma: { value: 0, bonus: 0, total: 0 },
			spark: { value: 0, bonus: 0, total: 0 }
		},
		profile_image: null,
		profile_thumbnail: null,
		abilities: {
			race_at_birth: [],
			race: [],
			common: [],
			flaws: []
		},
		owned_items: []
	};

	const mock_master_character: PrivateCharacter = {
		...mock_player_character,
		id: 2,
		name: 'Test Master',
		role: 'master',
		is_master: true
	};

	const mock_admin_character: PrivateCharacter = {
		...mock_player_character,
		id: 3,
		name: 'Test Admin',
		role: 'admin',
		is_master: true,
		is_admin: true
	};

	let get_character_spy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		get_character_spy = vi.spyOn(characterManager, 'getCharacter');
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('displays dice roll result correctly', () => {
		get_character_spy.mockReturnValue(mock_player_character);

		const { container } = render(DiceRollDisplay, {
			props: {
				dice_roll: base_dice_roll,
				location: mock_location
			}
		});

		// Check that the result value is displayed
		const result_value = container.querySelector('.dice-result-value');
		expect(result_value).toBeTruthy();
		expect(result_value?.textContent).toBe('8');

		// Check that the dice formula contains d10 and the roll result
		const formula = container.querySelector('.dice-formula');
		expect(formula?.textContent).toContain('d10');
		expect(formula?.textContent).toContain('8');
	});

	it('displays modifiers when present', () => {
		get_character_spy.mockReturnValue(mock_player_character);

		const dice_roll: DiceRoll = {
			...base_dice_roll,
			ability_skill_modifier: 3,
			ability_skill_name: 'strength',
			extra_modifier: 2,
			total: 20
		};

		const { container } = render(DiceRollDisplay, {
			props: {
				dice_roll,
				location: mock_location
			}
		});

		// Should show modifiers in the formula
		const formula = container.querySelector('.dice-formula');
		expect(formula).toBeTruthy();
		expect(formula?.textContent).toContain('FOR');
		expect(formula?.textContent).toContain('3');
		expect(formula?.textContent).toContain('+ 2');
		expect(formula?.textContent).toContain('= 20');
	});

	it('shows critical success class for natural 20', () => {
		get_character_spy.mockReturnValue(mock_player_character);

		const dice_roll: DiceRoll = {
			...base_dice_roll,
			dice_sides: 20,
			dice_roll_result: 20,
			total: 20
		};

		const { container } = render(DiceRollDisplay, {
			props: {
				dice_roll,
				location: mock_location
			}
		});

		const dice_roll_element = container.querySelector('.critical-success');
		expect(dice_roll_element).toBeTruthy();
	});

	it('shows critical failure class for natural 1', () => {
		get_character_spy.mockReturnValue(mock_player_character);

		const dice_roll: DiceRoll = {
			...base_dice_roll,
			dice_roll_result: 1,
			total: 1
		};

		const { container } = render(DiceRollDisplay, {
			props: {
				dice_roll,
				location: mock_location
			}
		});

		const dice_roll_element = container.querySelector('.critical-failure');
		expect(dice_roll_element).toBeTruthy();
	});

	it('shows cancel button only for MASTER/ADMIN', () => {
		get_character_spy.mockReturnValue(mock_player_character);

		const { container: player_container } = render(DiceRollDisplay, {
			props: {
				dice_roll: base_dice_roll,
				location: mock_location
			}
		});

		// Player should not see cancel button
		expect(player_container.querySelector('button')).toBeNull();

		get_character_spy.mockReturnValue(mock_master_character);

		const { container: master_container } = render(DiceRollDisplay, {
			props: {
				dice_roll: base_dice_roll,
				location: mock_location
			}
		});

		// Master should see cancel button
		expect(master_container.querySelector('button')).toBeTruthy();

		get_character_spy.mockReturnValue(mock_admin_character);

		const { container: admin_container } = render(DiceRollDisplay, {
			props: {
				dice_roll: base_dice_roll,
				location: mock_location
			}
		});

		// Admin should see cancel button
		expect(admin_container.querySelector('button')).toBeTruthy();
	});

	it('shows canceled style when status is canceled', () => {
		get_character_spy.mockReturnValue(mock_player_character);

		const dice_roll: DiceRoll = {
			...base_dice_roll,
			status: 'canceled'
		};

		const { container } = render(DiceRollDisplay, {
			props: {
				dice_roll,
				location: mock_location
			}
		});

		const dice_roll_element = container.querySelector('.canceled');
		expect(dice_roll_element).toBeTruthy();
	});

	it('displays ability name when present', () => {
		get_character_spy.mockReturnValue(mock_player_character);

		const dice_roll: DiceRoll = {
			...base_dice_roll,
			ability_id: 1,
			ability: {
				id: 1,
				name: 'Fireball',
				type: 'common',
				level: 3,
				use_type: 'active'
			}
		};

		render(DiceRollDisplay, {
			props: {
				dice_roll,
				location: mock_location
			}
		});

		expect(screen.getByText(/Fireball/)).toBeTruthy();
	});

	it('does not show cancel button when roll is already canceled', () => {
		get_character_spy.mockReturnValue(mock_master_character);

		const dice_roll: DiceRoll = {
			...base_dice_roll,
			status: 'canceled'
		};

		const { container } = render(DiceRollDisplay, {
			props: {
				dice_roll,
				location: mock_location
			}
		});

		// Should not show cancel button for already canceled roll
		expect(container.querySelector('button')).toBeNull();
	});

	it('displays ability level modifier for common abilities', () => {
		get_character_spy.mockReturnValue(mock_player_character);

		const dice_roll: DiceRoll = {
			...base_dice_roll,
			ability_id: 1,
			ability_skill_modifier: 10,
			ability_skill_name: 'strength',
			ability_level_modifier: 3,
			extra_modifier: 0,
			total: 28,
			dice_roll_result: 15,
			ability: {
				id: 1,
				name: 'Combat Mastery',
				type: 'common',
				level: 2,
				use_type: 'active'
			}
		};

		const { container } = render(DiceRollDisplay, {
			props: {
				dice_roll,
				location: mock_location
			}
		});

		const formula = container.querySelector('.dice-formula');
		expect(formula).toBeTruthy();
		expect(formula?.textContent).toContain('FOR');
		expect(formula?.textContent).toContain('10');
		expect(formula?.textContent).toContain('medio');
		expect(formula?.textContent).toContain('3');
		expect(formula?.textContent).toContain('= 28');
	});

	it('displays multiple stats separated by slash', () => {
		get_character_spy.mockReturnValue(mock_player_character);

		const dice_roll: DiceRoll = {
			...base_dice_roll,
			ability_skill_modifier: 8,
			ability_skill_name: 'strength/dexterity',
			total: 23,
			dice_roll_result: 15
		};

		const { container } = render(DiceRollDisplay, {
			props: {
				dice_roll,
				location: mock_location
			}
		});

		const formula = container.querySelector('.dice-formula');
		expect(formula).toBeTruthy();
		expect(formula?.textContent).toContain('FOR/DES');
		expect(formula?.textContent).toContain('8');
	});
});
