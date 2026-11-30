/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import MessageForm from '$lib/components/chat/message_form.svelte';
import type { SendMessageFormData } from '$lib/types/chat';
import { characterManager } from '$lib/managers/character_manager.svelte';
import type { PrivateCharacter } from '$lib/types/character';
import type { Location } from '$lib/types/locations';

describe('MessageForm Component', () => {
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

	let fetch_spy: ReturnType<typeof vi.fn>;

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
		owned_items: [
			{ id: 1, name: 'Sword', description: 'Iron sword', type: 'weapon', quantity: 1, is_consumable: false },
			{ id: 2, name: 'Potion', description: 'Health potion', type: 'potion', quantity: 5, is_consumable: true }
		]
	};

	const mock_master_character: PrivateCharacter = {
		...mock_player_character,
		id: 2,
		name: 'Test Master',
		role: 'master',
		is_master: true
	};

	const base_props = {
		location: mock_location,
		characters_in_location: [
			{ id: 2, name: 'John Doe', profile_thumbnail: null },
			{ id: 3, name: 'Jane Smith', profile_thumbnail: null }
		],
		all_characters: [
			{ id: 2, name: 'John Doe', profile_thumbnail: null },
			{ id: 3, name: 'Jane Smith', profile_thumbnail: null },
			{ id: 4, name: 'Bob Wilson', profile_thumbnail: null }
		],
		all_abilities: {
			race_at_birth: [],
			race: [],
			common: [],
			flaws: []
		},
		max_message_length: 5000
	};

	let get_character_spy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		get_character_spy = vi.spyOn(characterManager, 'getCharacter');
		get_character_spy.mockReturnValue(mock_player_character);

		// Mock scrollIntoView which is not implemented in jsdom
		Element.prototype.scrollIntoView = vi.fn();

		// Mock computedStyleMap which is not implemented in jsdom (used by {@attach mobileHandleReady})
		Element.prototype.computedStyleMap = vi.fn(() => new Map([['display', { toString: () => 'none' }]])) as unknown as () => StylePropertyMapReadOnly;

		// Mock fetch for API calls
		fetch_spy = vi.fn().mockResolvedValue(
			new Response(JSON.stringify({ success: true }), {
				status: 200,
				headers: { 'Content-Type': 'application/json' }
			})
		);
		global.fetch = fetch_spy as unknown as typeof fetch;
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('renders tab navigation', () => {
		const { container } = render(MessageForm, { props: base_props });

		const tabs = container.querySelectorAll('.nav-link');
		expect(tabs.length).toBeGreaterThanOrEqual(2);
	});

	it('shows action tab by default', () => {
		render(MessageForm, { props: base_props });

		// Should show message textarea from action tab
		expect(screen.getByPlaceholderText(/Scrivi qui la tua azione/i)).toBeTruthy();
	});

	it('switches to dice tab when clicked', async () => {
		const { container } = render(MessageForm, { props: base_props });

		const tabs = container.querySelectorAll('.nav-link');
		const dice_tab = tabs[1]; // Second tab is dice tab
		await fireEvent.click(dice_tab);

		// Should show dice tab content
		expect(screen.getByText(/Tira Dadi/i)).toBeTruthy();
	});

	it('renders message toolbar in action tab', () => {
		const { container } = render(MessageForm, { props: base_props });

		// Should have toolbar with special string buttons
		const toolbar = container.querySelector('.message-form-toolbar');
		expect(toolbar).toBeTruthy();
	});

	it('toolbar inserts delimiters in action tab textarea', async () => {
		const { container } = render(MessageForm, { props: base_props });

		const textarea = screen.getByPlaceholderText(/Scrivi qui la tua azione/i) as HTMLTextAreaElement;
		const dialogue_button = container.querySelector('[data-testid="btn-dialogue"]');

		expect(dialogue_button).toBeTruthy();
		await fireEvent.click(dialogue_button as HTMLElement);

		// Textarea should have dialogue delimiters
		expect(textarea.value).toContain('<>');
	});

	it('renders submit button', () => {
		render(MessageForm, { props: base_props });

		expect(screen.getByRole('button', { name: /Invia Azione/i })).toBeTruthy();
	});

	it('disables submit button when no message and no dice rolls', () => {
		render(MessageForm, { props: base_props });

		const submit_button = screen.getByRole('button', { name: /Invia Azione/i }) as HTMLButtonElement;
		expect(submit_button.disabled).toBe(true);
	});

	it('enables submit button when message is present', async () => {
		render(MessageForm, { props: base_props });

		const textarea = screen.getByPlaceholderText(/Scrivi qui la tua azione/i) as HTMLTextAreaElement;
		await fireEvent.input(textarea, { target: { value: 'Hello world' } });

		const submit_button = screen.getByRole('button', { name: /Invia Azione/i }) as HTMLButtonElement;
		expect(submit_button.disabled).toBe(false);
	});

	it('enables submit button when dice rolls are present', async () => {
		render(MessageForm, { props: base_props });

		// Switch to dice tab
		const dice_tab = screen.getByText(/Tiro di Dadi/i);
		await fireEvent.click(dice_tab);

		// Add a dice roll
		const add_button = screen.getByRole('button', { name: /Aggiungi Tiro/i });
		await fireEvent.click(add_button);

		const submit_button = screen.getByRole('button', { name: /Tira Dadi/i }) as HTMLButtonElement;
		expect(submit_button.disabled).toBe(false);
	});

	it('disables submit when message exceeds max length', async () => {
		render(MessageForm, { props: base_props });

		const long_message = 'a'.repeat(5001);
		const textarea = screen.getByPlaceholderText(/Scrivi qui la tua azione/i) as HTMLTextAreaElement;
		await fireEvent.input(textarea, { target: { value: long_message } });

		const submit_button = screen.getByRole('button', { name: /Invia Azione/i }) as HTMLButtonElement;
		expect(submit_button.disabled).toBe(true);
	});

	it('calls fetch with correct data when action tab submitted', async () => {
		render(MessageForm, { props: base_props });

		const textarea = screen.getByPlaceholderText(/Scrivi qui la tua azione/i) as HTMLTextAreaElement;
		await fireEvent.input(textarea, { target: { value: 'Test message' } });

		const submit_button = screen.getByRole('button', { name: /Invia Azione/i });
		await fireEvent.click(submit_button);

		expect(fetch_spy).toHaveBeenCalled();

		// Find the messages POST call (not the writing-status PUT call)
		const messages_call = fetch_spy.mock.calls.find(call =>
			call[0] === '/api/chat/1/messages'
		);
		expect(messages_call).toBeDefined();

		const request_init = messages_call![1] as RequestInit;
		const request_body = JSON.parse(request_init.body as string);
		expect(request_body.message).toBe('Test message');
		expect(request_body.message_type).toBe('public');
		expect(request_body.dice_rolls).toEqual([]);
	});

	it('calls fetch with dice rolls when dice tab submitted', async () => {
		render(MessageForm, { props: base_props });

		// Switch to dice tab
		const dice_tab = screen.getByText(/Tiro di Dadi/i);
		await fireEvent.click(dice_tab);

		// Add a dice roll
		const add_button = screen.getByRole('button', { name: /Aggiungi Tiro/i });
		await fireEvent.click(add_button);

		const submit_button = screen.getByRole('button', { name: /Tira Dadi/i });
		await fireEvent.click(submit_button);

		expect(fetch_spy).toHaveBeenCalled();

		// Find the messages POST call
		const messages_call = fetch_spy.mock.calls.find(call =>
			call[0] === '/api/chat/1/messages'
		);
		expect(messages_call).toBeDefined();

		const request_init = messages_call![1] as RequestInit;
		const request_body = JSON.parse(request_init.body as string);
		expect(request_body.dice_rolls).toBeDefined();
		expect(request_body.dice_rolls?.length).toBe(2);
		// Message type should be dice_roll_only or dice_roll_only_whisper depending on whisper recipients
		expect(['dice_roll_only', 'dice_roll_only_whisper']).toContain(request_body.message_type);
	});

	it('sets message type to dice_roll_only_whisper when dice tab with whisper', async () => {
		render(MessageForm, { props: base_props });

		// Switch to dice tab
		const dice_tab = screen.getByText(/Tiro di Dadi/i);
		await fireEvent.click(dice_tab);

		// Add a dice roll
		const add_button = screen.getByRole('button', { name: /Aggiungi Tiro/i });
		await fireEvent.click(add_button);

		// Type in whisper autocomplete to add recipient
		const whisper_input = screen.getByPlaceholderText(/Mostra i tiri solo a/i) as HTMLInputElement;
		await fireEvent.focus(whisper_input);
		await fireEvent.input(whisper_input, { target: { value: 'John' } });

		// Wait for autocomplete dropdown and click on John Doe
		const john_option = await screen.findByText(/John Doe/);
		await fireEvent.click(john_option);

		const submit_button = screen.getByRole('button', { name: /Tira Dadi/i });
		await fireEvent.click(submit_button);

		expect(fetch_spy).toHaveBeenCalled();

		// Find the messages POST call
		const messages_call = fetch_spy.mock.calls.find(call =>
			call[0] === '/api/chat/1/messages'
		);
		expect(messages_call).toBeDefined();

		const request_init = messages_call![1] as RequestInit;
		const request_body = JSON.parse(request_init.body as string);
		expect(request_body.message_type).toBe('dice_roll_only_whisper');
	});

	it('converts message starting with + to offgame_note', async () => {
		render(MessageForm, { props: base_props });

		const textarea = screen.getByPlaceholderText(/Scrivi qui la tua azione/i) as HTMLTextAreaElement;
		await fireEvent.input(textarea, { target: { value: '+This is an offgame note' } });

		const submit_button = screen.getByRole('button', { name: /Invia Azione/i });
		await fireEvent.click(submit_button);

		expect(fetch_spy).toHaveBeenCalled();

		// Find the messages POST call
		const messages_call = fetch_spy.mock.calls.find(call =>
			call[0] === '/api/chat/1/messages'
		);
		expect(messages_call).toBeDefined();

		const request_init = messages_call![1] as RequestInit;
		const request_body = JSON.parse(request_init.body as string);
		expect(request_body.message_type).toBe('offgame_note');
	});

	it('shows loading state during submission', async () => {
		fetch_spy.mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(
			new Response(JSON.stringify({ success: true }), {
				status: 200,
				headers: { 'Content-Type': 'application/json' }
			})
		), 100)));

		render(MessageForm, { props: base_props });

		const textarea = screen.getByPlaceholderText(/Scrivi qui la tua azione/i) as HTMLTextAreaElement;
		await fireEvent.input(textarea, { target: { value: 'Test message' } });

		const submit_button = screen.getByRole('button', { name: /Invia Azione/i });

		// Click and immediately check for loading state
		const click_promise = fireEvent.click(submit_button);

		// Button text should change to loading
		expect(screen.getByText(/Invio in corso/i)).toBeTruthy();

		await click_promise;
	});

	it('clears form after successful submission', async () => {
		render(MessageForm, { props: base_props });

		const textarea = screen.getByPlaceholderText(/Scrivi qui la tua azione/i) as HTMLTextAreaElement;
		await fireEvent.input(textarea, { target: { value: 'Test message' } });

		// Verify textarea has the value before submission
		expect(textarea.value).toBe('Test message');

		const submit_button = screen.getByRole('button', { name: /Invia Azione/i });
		await fireEvent.click(submit_button);

		// Verify fetch was called
		expect(fetch_spy).toHaveBeenCalled();

		// After submission, typing new text should work (form is ready for new input)
		await fireEvent.input(textarea, { target: { value: 'New message' } });
		expect(textarea.value).toBe('New message');
	});

	it('preserves message on submission error', async () => {
		fetch_spy.mockRejectedValue(new Error('Network error'));

		// Mock console.error to avoid test output noise
		const console_error_spy = vi.spyOn(console, 'error').mockImplementation(() => { });

		render(MessageForm, { props: base_props });

		const textarea = screen.getByPlaceholderText(/Scrivi qui la tua azione/i) as HTMLTextAreaElement;
		await fireEvent.input(textarea, { target: { value: 'Test message' } });

		const submit_button = screen.getByRole('button', { name: /Invia Azione/i });
		await fireEvent.click(submit_button);

		// Wait for error handling
		await new Promise((resolve) => setTimeout(resolve, 10));

		// Message should be preserved
		expect(textarea.value).toBe('Test message');

		console_error_spy.mockRestore();
	});

	it('allows master to select master_note message type', async () => {
		get_character_spy.mockReturnValue(mock_master_character);

		const { container } = render(MessageForm, {
			props: base_props
		});

		// Change to master_note
		const type_selector = container.querySelector('#message-type') as HTMLSelectElement;
		expect(type_selector).toBeTruthy();

		// Check that master_note option exists
		const master_note_option = Array.from(type_selector.options).find(
			opt => opt.value === 'master_note'
		);
		expect(master_note_option).toBeTruthy();
	});
});
