/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import MessageFormActionTab from '$lib/components/chat/message_form_action_tab.svelte';
import { characterManager } from '$lib/managers/character_manager.svelte';
import { settingsManager } from '$lib/managers/settings_manager.svelte';
import type { PrivateCharacter } from '$lib/types/character';
import type { Location } from '$lib/types/locations';

describe('MessageFormActionTab Component', () => {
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

	const base_props = {
		location: mock_location,
		message: '',
		character_tag: '',
		message_tag: '',
		max_message_length: 5000,
		characters_in_location: [
			{ id: 1, name: 'John Doe', profile_thumbnail: null },
			{ id: 2, name: 'Jane Smith', profile_thumbnail: null }
		],
		all_characters: [
			{ id: 1, name: 'John Doe', profile_thumbnail: null },
			{ id: 2, name: 'Jane Smith', profile_thumbnail: null },
			{ id: 3, name: 'Bob Wilson', profile_thumbnail: null }
		],
		all_abilities: {
			race_at_birth: [],
			race: [],
			common: [],
			flaws: []
		},
		onmessagesubmit: vi.fn()
	};

	let get_character_spy: ReturnType<typeof vi.spyOn>;
	let get_settings_spy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		get_character_spy = vi.spyOn(characterManager, 'getCharacter');
		get_character_spy.mockReturnValue(mock_player_character);

		get_settings_spy = vi.spyOn(settingsManager, 'getSettings');
		get_settings_spy.mockReturnValue({
			chat_layout: 'default',
			dice_sound_enabled: true,
			message_sound_enabled: true
		});

		// Mock scrollIntoView which is not implemented in jsdom
		Element.prototype.scrollIntoView = vi.fn();

		// Mock fetch for writing status endpoint
		global.fetch = vi.fn((url) => {
			const url_string = url.toString();
			if (url_string.includes('/writing-status')) {
				return Promise.resolve(new Response('{}', { status: 200 }));
			}
			return Promise.resolve(new Response('{}', { status: 200 }));
		}) as typeof fetch;
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('renders message textarea', () => {
		render(MessageFormActionTab, { props: base_props });

		const textarea = screen.getByPlaceholderText(/scrivi qui la tua azione/i);
		expect(textarea).toBeTruthy();
	});

	it('renders character tag input', () => {
		render(MessageFormActionTab, { props: base_props });

		const character_tag_input = screen.getByPlaceholderText(/tag personaggio/i);
		expect(character_tag_input).toBeTruthy();
	});

	it('renders message tag input', () => {
		render(MessageFormActionTab, { props: base_props });

		const message_tag_input = screen.getByPlaceholderText(/tag azione/i);
		expect(message_tag_input).toBeTruthy();
	});

	it('renders message type selector', () => {
		render(MessageFormActionTab, { props: base_props });

		const select = screen.getByDisplayValue('Pubblica');
		expect(select).toBeTruthy();
	});

	it('shows character count indicator', () => {
		render(MessageFormActionTab, { props: base_props });

		const char_count = screen.getByText(/0 \/ 5000/);
		expect(char_count).toBeTruthy();
	});

	it('renders submit button', () => {
		render(MessageFormActionTab, { props: base_props });

		const submit_button = screen.getByRole('button', { name: /invia azione/i });
		expect(submit_button).toBeTruthy();
	});

	it('disables submit button when message is empty', () => {
		render(MessageFormActionTab, { props: base_props });

		const submit_button = screen.getByRole('button', { name: /invia azione/i }) as HTMLButtonElement;
		expect(submit_button.disabled).toBe(true);
	});

	it('enables submit button when message is not empty', async () => {
		render(MessageFormActionTab, { props: { ...base_props, message: 'Test message' } });

		const submit_button = screen.getByRole('button', { name: /invia azione/i }) as HTMLButtonElement;
		expect(submit_button.disabled).toBe(false);
	});

	it('updates character count when message changes', () => {
		render(MessageFormActionTab, { props: { ...base_props, message: 'Test' } });

		const char_count = screen.getByText(/4 \/ 5000/);
		expect(char_count).toBeTruthy();
	});

	it('shows warning when approaching character limit', () => {
		const long_message = 'a'.repeat(4600); // 92% of 5000
		render(MessageFormActionTab, { props: { ...base_props, message: long_message } });

		const char_count = screen.getByText(new RegExp(`${long_message.length} / 5000`));
		expect(char_count.className).toContain('text-warning');
	});

	it('shows error when exceeding character limit', () => {
		const too_long_message = 'a'.repeat(5100);
		render(MessageFormActionTab, { props: { ...base_props, message: too_long_message } });

		const char_count = screen.getByText(new RegExp(`${too_long_message.length} / 5000`));
		expect(char_count.className).toContain('text-danger');
	});

	it('disables submit button when message exceeds max length', () => {
		const too_long_message = 'a'.repeat(5100);
		render(MessageFormActionTab, { props: { ...base_props, message: too_long_message } });

		const submit_button = screen.getByRole('button', { name: /invia azione/i }) as HTMLButtonElement;
		expect(submit_button.disabled).toBe(true);
	});

	it('renders autocomplete for whisper recipients', () => {
		render(MessageFormActionTab, { props: base_props });

		const autocomplete_input = screen.getByPlaceholderText(/sussurra a/i);
		expect(autocomplete_input).toBeTruthy();
	});

	it('shows master note option for master role', () => {
		get_character_spy.mockReturnValue(mock_master_character);

		render(MessageFormActionTab, { props: base_props });

		const select = screen.getByDisplayValue('Pubblica');
		const options = Array.from(select.querySelectorAll('option')).map((opt) => opt.textContent);

		expect(options).toContain('Nota Master');
	});

	it('does not show master note option for player role', () => {
		render(MessageFormActionTab, { props: base_props });

		const select = screen.getByDisplayValue('Pubblica');
		const options = Array.from(select.querySelectorAll('option')).map((opt) => opt.textContent);

		expect(options).not.toContain('Nota Master');
	});

	it('renders message toolbar', () => {
		render(MessageFormActionTab, { props: base_props });

		// The toolbar should have buttons for inserting delimiters
		const toolbar_button = screen.getByRole('button', { name: '' }); // Dropdown toggle
		expect(toolbar_button).toBeTruthy();
	});

	it('calls onmessagesubmit when submit button is clicked', async () => {
		const on_submit = vi.fn().mockResolvedValue(undefined);

		render(MessageFormActionTab, {
			props: {
				...base_props,
				message: 'Test message',
				onmessagesubmit: on_submit
			}
		});

		const submit_button = screen.getByRole('button', { name: /invia azione/i });
		await fireEvent.click(submit_button);

		await waitFor(() => {
			expect(on_submit).toHaveBeenCalledWith({
				message: 'Test message',
				message_type: 'public',
				character_tag: '',
				message_tag: '',
				whisper_recipients: [],
				is_master_group_whisper: false,
				dice_rolls: [],
			});
		});
	});

	it('trims message before submitting', async () => {
		const on_submit = vi.fn().mockResolvedValue(undefined);

		render(MessageFormActionTab, {
			props: {
				...base_props,
				message: '  Test message  ',
				onmessagesubmit: on_submit
			}
		});

		const submit_button = screen.getByRole('button', { name: /invia azione/i });
		await fireEvent.click(submit_button);

		await waitFor(() => {
			expect(on_submit).toHaveBeenCalledWith(
				expect.objectContaining({
					message: 'Test message'
				})
			);
		});
	});

	it('disables submit button while submitting', async () => {
		const on_submit = vi.fn().mockImplementation(
			() => new Promise((resolve) => setTimeout(resolve, 100))
		);

		render(MessageFormActionTab, {
			props: {
				...base_props,
				message: 'Test message',
				onmessagesubmit: on_submit
			}
		});

		const submit_button = screen.getByRole('button', { name: /invia azione/i }) as HTMLButtonElement;
		await fireEvent.click(submit_button);

		expect(submit_button.disabled).toBe(true);
		expect(screen.getByText(/invio in corso/i)).toBeTruthy();
	});
});
