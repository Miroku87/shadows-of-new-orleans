/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import MessageFormDiceTab from '$lib/components/chat/message_form_dice_tab.svelte';
import type { DiceRollFormData } from '$lib/types/chat';
import { characterManager } from '$lib/managers/character_manager.svelte';
import type { PrivateCharacter } from '$lib/types/character';
import { ABILITY_ID_WILD_MAGIC } from '$config/abilities';

describe('MessageFormDiceTab Component', () => {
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
			common: [
				{ id: 1, name: 'Fireball', type: 'common', level: 3, use_type: 'active', races: [], sub_races: [], description: 'Test ability', cost: 0, is_upgradable: false, is_active: true },
				{ id: 2, name: 'Shield', type: 'common', level: 1, use_type: 'passive', races: [], sub_races: [], description: 'Test ability', cost: 0, is_upgradable: false, is_active: true }
			],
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

	const base_props = {
		characters_in_location: [
			{ id: 1, name: 'John Doe' },
			{ id: 2, name: 'Jane Smith' }
		],
		onmessagesubmit: vi.fn().mockResolvedValue(undefined)
	};

	let get_character_spy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		get_character_spy = vi.spyOn(characterManager, 'getCharacter');
		get_character_spy.mockReturnValue(mock_player_character);
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('renders add dice roll button', () => {
		render(MessageFormDiceTab, { props: base_props });

		const add_button = screen.getByRole('button', { name: /Aggiungi Tiro/i });
		expect(add_button).toBeTruthy();
	});

	it('shows empty state message after removing all dice rolls', async () => {
		const { container } = render(MessageFormDiceTab, { props: base_props });

		// Component starts with 1 dice roll by default, remove it
		const remove_button = container.querySelector('[data-testid="remove-dice-roll-0"]');
		expect(remove_button).toBeTruthy();

		await fireEvent.click(remove_button as HTMLElement);

		// Should show empty state after removing the only dice roll
		expect(screen.getByText(/Non hai ancora aggiunto/i)).toBeTruthy();
	});

	it('adds dice roll when add button clicked', async () => {
		const { container } = render(MessageFormDiceTab, {
			props: base_props
		});

		const add_button = screen.getByRole('button', { name: /Aggiungi Tiro/i });
		await fireEvent.click(add_button);

		// After adding, should show 2 dice rolls (1 initial + 1 added)
		// Check for 2 ability selectors and 2 extra modifier labels
		const ability_selectors = container.querySelectorAll('select[data-testid^="ability-"]');
		expect(ability_selectors.length).toBe(2);

		expect(screen.getAllByText(/Modificatore Extra/i).length).toBeGreaterThanOrEqual(2);
	});

	it('renders dice roll configuration when dice rolls present', async () => {
		const { container } = render(MessageFormDiceTab, {
			props: base_props
		});

		// Add a dice roll first
		const add_button = screen.getByRole('button', { name: /Aggiungi Tiro/i });
		await fireEvent.click(add_button);

		// Should show ability selector with optgroup labels
		const ability_selectors = container.querySelectorAll('select[data-testid^="ability-"]');
		expect(ability_selectors.length).toBeGreaterThan(0);

		// Verify it has optgroups with "Abilità" label
		const optgroups = container.querySelectorAll('select[data-testid^="ability-"] optgroup[label="Abilità"]');
		expect(optgroups.length).toBeGreaterThan(0);
	});

	it('renders ability selector for each dice roll', async () => {
		const { container } = render(MessageFormDiceTab, {
			props: base_props
		});

		// Add a dice roll (now there will be 2: initial + added)
		const add_button = screen.getByRole('button', { name: /Aggiungi Tiro/i });
		await fireEvent.click(add_button);

		// Should show ability selector with characteristics and abilities
		// Now we have characteristics and abilities in optgroups
		const selectors = container.querySelectorAll('select[data-testid^="ability-"]');
		expect(selectors.length).toBe(2); // 2 dice rolls

		// Verify first selector has optgroups for characteristics and abilities
		const first_selector = selectors[0] as HTMLSelectElement;
		const optgroups = first_selector.querySelectorAll('optgroup');
		expect(optgroups.length).toBeGreaterThanOrEqual(2); // At least characteristics and abilities
	});

	it('renders extra modifier input for each dice roll', async () => {
		render(MessageFormDiceTab, {
			props: base_props
		});

		// Add a dice roll (now there will be 2: initial + added)
		const add_button = screen.getByRole('button', { name: /Aggiungi Tiro/i });
		await fireEvent.click(add_button);

		// Should have 2 extra modifier inputs (getAllByText because there are 2 dice rolls)
		expect(screen.getAllByText(/Modificatore Extra/i).length).toBe(2);
	});

	it('shows remove button for each dice roll', async () => {
		const { container } = render(MessageFormDiceTab, {
			props: base_props
		});

		// Add a dice roll first
		const add_button = screen.getByRole('button', { name: /Aggiungi Tiro/i });
		await fireEvent.click(add_button);

		const remove_button = container.querySelector('[data-testid="remove-dice-roll-0"]');
		expect(remove_button).toBeTruthy();
	});

	it('removes dice roll when remove button clicked', async () => {
		const { container } = render(MessageFormDiceTab, {
			props: base_props
		});

		// Add a dice roll (now there are 2: initial + added)
		const add_button = screen.getByRole('button', { name: /Aggiungi Tiro/i });
		await fireEvent.click(add_button);

		// Remove first dice roll
		const remove_button_0 = container.querySelector('[data-testid="remove-dice-roll-0"]');
		expect(remove_button_0).toBeTruthy();
		await fireEvent.click(remove_button_0 as HTMLElement);

		// Should still have 1 dice roll, remove it too
		const remove_button_1 = container.querySelector('[data-testid="remove-dice-roll-0"]');
		expect(remove_button_1).toBeTruthy();
		await fireEvent.click(remove_button_1 as HTMLElement);

		// Should show empty state after removing all dice rolls
		expect(screen.getByText(/Non hai ancora aggiunto/i)).toBeTruthy();
	});

	it('updates ability when selector changed', async () => {
		const { container } = render(MessageFormDiceTab, {
			props: base_props
		});

		// Add a dice roll first
		const add_button = screen.getByRole('button', { name: /Aggiungi Tiro/i });
		await fireEvent.click(add_button);

		const ability_selector = container.querySelector(
			'select[data-testid="ability-0"]'
		) as HTMLSelectElement;
		expect(ability_selector).toBeTruthy();

		await fireEvent.change(ability_selector, { target: { value: '1' } });

		// Should still render without errors
		expect(ability_selector.value).toBe('1');
	});

	it('updates extra modifier when input changed', async () => {
		const { container } = render(MessageFormDiceTab, {
			props: base_props
		});

		// Add a dice roll first
		const add_button = screen.getByRole('button', { name: /Aggiungi Tiro/i });
		await fireEvent.click(add_button);

		const modifier_input = container.querySelector(
			'input[data-testid="extra-modifier-0"]'
		) as HTMLInputElement;
		expect(modifier_input).toBeTruthy();

		await fireEvent.input(modifier_input, { target: { value: '5' } });

		// Should still render without errors
		expect(modifier_input.value).toBe('5');
	});

	it('shows whisper section for dice rolls', () => {
		render(MessageFormDiceTab, { props: base_props });

		// Should show autocomplete input for whisper recipients
		const whisper_input = screen.getByPlaceholderText(/Mostra i tiri solo a/i);
		expect(whisper_input).toBeTruthy();
	});

	it('calls onmessagesubmit when submit button clicked with dice rolls', async () => {
		const on_submit = vi.fn().mockResolvedValue(undefined);

		render(MessageFormDiceTab, {
			props: {
				...base_props,
				onmessagesubmit: on_submit
			}
		});

		// Add a dice roll (now there will be 2: initial + added)
		const add_button = screen.getByRole('button', { name: /Aggiungi Tiro/i });
		await fireEvent.click(add_button);

		// Submit
		const submit_button = screen.getByRole('button', { name: /Tira Dadi/i });
		await fireEvent.click(submit_button);

		expect(on_submit).toHaveBeenCalled();
		const call_args = on_submit.mock.calls[0][0];
		expect(call_args.message_type).toBe('dice_roll_only');
		expect(call_args.dice_rolls.length).toBe(2); // 1 initial + 1 added
		expect(call_args.dice_rolls[0].dice_sides).toBe(10); // Verify d10 default
		expect(call_args.dice_rolls[1].dice_sides).toBe(10); // Verify d10 default
	});

	it('initializes with d10 for pure rolls by default', () => {
		const { container } = render(MessageFormDiceTab, { props: base_props });

		const dice_type_selector = container.querySelector(
			'select[data-testid="dice-type-0"]'
		) as HTMLSelectElement;

		expect(dice_type_selector).toBeTruthy();
		expect(dice_type_selector.value).toBe('10');
	});

	it('renders dice type selector for each dice roll', async () => {
		const { container } = render(MessageFormDiceTab, { props: base_props });

		const add_button = screen.getByRole('button', { name: /Aggiungi Tiro/i });
		await fireEvent.click(add_button);

		const dice_type_selectors = container.querySelectorAll('[data-testid^="dice-type-"]');
		expect(dice_type_selectors.length).toBe(2);
	});

	it('renders all dice type options', () => {
		const { container } = render(MessageFormDiceTab, { props: base_props });

		const dice_type_selector = container.querySelector(
			'select[data-testid="dice-type-0"]'
		) as HTMLSelectElement;

		expect(dice_type_selector).toBeTruthy();

		const options = Array.from(dice_type_selector.options).map((opt) => opt.value);
		expect(options).toEqual(['4', '6', '8', '10', '12', '20', '100']);
	});

	it('disables dice type selector when ability is selected', async () => {
		const { container } = render(MessageFormDiceTab, { props: base_props });

		const dice_type_selector = container.querySelector(
			'select[data-testid="dice-type-0"]'
		) as HTMLSelectElement;
		const ability_selector = container.querySelector(
			'select[data-testid="ability-0"]'
		) as HTMLSelectElement;

		expect(dice_type_selector.disabled).toBe(false);

		await fireEvent.change(ability_selector, { target: { value: '1' } });
		expect(dice_type_selector.disabled).toBe(true);

		await fireEvent.change(ability_selector, { target: { value: '' } });
		expect(dice_type_selector.disabled).toBe(false);
	});

	it('updates dice sides when dice type selector changed', async () => {
		const { container } = render(MessageFormDiceTab, { props: base_props });

		const dice_type_selector = container.querySelector(
			'select[data-testid="dice-type-0"]'
		) as HTMLSelectElement;

		expect(dice_type_selector.value).toBe('10');

		await fireEvent.change(dice_type_selector, { target: { value: '100' } });
		expect(dice_type_selector.value).toBe('100');
	});

	it('preserves custom dice selection when switching ability state', async () => {
		const { container } = render(MessageFormDiceTab, { props: base_props });

		const dice_type_selector = container.querySelector(
			'select[data-testid="dice-type-0"]'
		) as HTMLSelectElement;
		const ability_selector = container.querySelector(
			'select[data-testid="ability-0"]'
		) as HTMLSelectElement;

		await fireEvent.change(dice_type_selector, { target: { value: '12' } });
		expect(dice_type_selector.value).toBe('12');

		await fireEvent.change(ability_selector, { target: { value: '1' } });
		expect(dice_type_selector.value).toBe('12');

		await fireEvent.change(ability_selector, { target: { value: '' } });
		expect(dice_type_selector.value).toBe('12');
	});

	it('renders Magia Selvaggia option in the Speciali optgroup', () => {
		const { container } = render(MessageFormDiceTab, { props: base_props });

		const ability_selector = container.querySelector(
			'select[data-testid="ability-0"]'
		) as HTMLSelectElement;

		const speciali_optgroup = ability_selector.querySelector('optgroup[label="Speciali"]');
		expect(speciali_optgroup).toBeTruthy();

		const options = speciali_optgroup!.querySelectorAll('option');
		const wild_magic_option = Array.from(options).find(
			(opt) => opt.value === String(ABILITY_ID_WILD_MAGIC)
		);
		expect(wild_magic_option).toBeTruthy();
		expect(wild_magic_option!.textContent).toContain('Magia Selvaggia');
	});

	it('submits with correct dice_sides for new default', async () => {
		const on_submit = vi.fn().mockResolvedValue(undefined);

		render(MessageFormDiceTab, {
			props: {
				...base_props,
				onmessagesubmit: on_submit
			}
		});

		const submit_button = screen.getByRole('button', { name: /Tira Dadi/i });
		await fireEvent.click(submit_button);

		expect(on_submit).toHaveBeenCalled();
		const call_args = on_submit.mock.calls[0][0];
		expect(call_args.dice_rolls[0].dice_sides).toBe(10);
	});
});
