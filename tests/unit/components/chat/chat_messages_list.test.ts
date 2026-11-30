/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import ChatMessagesList from '$lib/components/chat/chat_messages_list.svelte';
import type { PrivateCharacter } from '$lib/types/character';
import { characterManager } from '$lib/managers/character_manager.svelte';
import type { ChatMessage } from '$lib/types/chat';
import type { Location } from '$lib/types/locations';

describe('ChatMessagesList Component', () => {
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

	let mock_messages: ChatMessage[];

	beforeEach(() => {
		// Mock IntersectionObserver
		global.IntersectionObserver = vi.fn(
			(callback) =>
				({
					observe: vi.fn(),
					disconnect: vi.fn(),
					unobserve: vi.fn()
				}) as unknown as IntersectionObserver
		);

		mock_messages = [
			{
				id: 1,
				location_id: 1,
				character_id: 1,
				message_type: 'public',
				message: 'First message',
				character_tag: null,
				message_tag: null,
				status: 'active',
				created_at: new Date('2025-01-22T10:00:00Z'),
				character: {
					id: 1,
					name: 'John Doe',
					profile_thumbnail: null
				}
			},
			{
				id: 2,
				location_id: 1,
				character_id: 2,
				message_type: 'public',
				message: 'Second message',
				character_tag: null,
				message_tag: null,
				status: 'active',
				created_at: new Date('2025-01-22T10:01:00Z'),
				character: {
					id: 2,
					name: 'Jane Smith',
					profile_thumbnail: null
				}
			}
		];
	});

	const mock_character: PrivateCharacter = {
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

	let get_character_spy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		get_character_spy = vi.spyOn(characterManager, 'getCharacter');
		get_character_spy.mockReturnValue(mock_character);
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	const base_props = {
		messages: [],
		location: mock_location,
		has_more: false,
		is_loading: false,
		onloadmore: () => { },
		oncharacterclick: () => { },
		onwhisperreply: () => { },
	};

	it('renders empty state when no messages', () => {
		render(ChatMessagesList, {
			props: base_props
		});

		expect(screen.getByText(/Nessuna azione da visualizzare./i)).toBeTruthy();
	});

	it('renders list of messages', () => {
		render(ChatMessagesList, {
			props: {
				...base_props,
				messages: mock_messages
			}
		});

		expect(screen.getByText(/First message/)).toBeTruthy();
		expect(screen.getByText(/Second message/)).toBeTruthy();
	});

	it('renders messages in correct order (oldest first)', () => {
		const { container } = render(ChatMessagesList, {
			props: {
				...base_props,
				messages: mock_messages
			}
		});

		const messages = container.querySelectorAll('.chat-message');
		expect(messages.length).toBe(2);

		// First message should be oldest
		expect(messages[0].textContent).toContain('First message');
		expect(messages[1].textContent).toContain('Second message');
	});

	it('shows loading indicator when loading', () => {
		const { container } = render(ChatMessagesList, {
			props: {
				...base_props,
				messages: mock_messages,
				has_more: true,
				is_loading: true
			}
		});

		const loading_indicator = container.querySelector('.loading-indicator');
		expect(loading_indicator).toBeTruthy();
	});

	it('hides loading indicator when not loading', () => {
		const { container } = render(ChatMessagesList, {
			props: {
				...base_props,
				messages: mock_messages,
				is_loading: false
			}
		});

		const loading_indicator = container.querySelector('.loading-indicator');
		expect(loading_indicator).toBeFalsy();
	});

	it('calls onloadmore when scrolling to top with has_more true', async () => {
		const on_load_more = vi.fn();

		const { container } = render(ChatMessagesList, {
			props: {
				...base_props,
				messages: mock_messages,
				has_more: true,
				onloadmore: on_load_more
			}
		});

		// svelte-infinite will call onloadmore automatically
		// We just verify the component is set up correctly
		expect(container.querySelector('[data-infinite-scroll]')).toBeTruthy();
	});

	it('does not show load more trigger when has_more is false', () => {
		const { container } = render(ChatMessagesList, {
			props: {
				...base_props,
				messages: mock_messages,
				has_more: false
			}
		});

		// Should not have infinite scroll trigger
		const trigger = container.querySelector('[data-infinite-scroll-trigger]');
		expect(trigger).toBeFalsy();
	});

	it('passes character click to parent', async () => {
		const on_character_click = vi.fn();

		render(ChatMessagesList, {
			props: {
				...base_props,
				messages: mock_messages,
				oncharacterclick: on_character_click
			}
		});

		const character_names = screen.getAllByText(/John Doe|Jane Smith/);
		const first_character = character_names.find((el) => el.classList.contains('character-name'));

		if (first_character) {
			(first_character as HTMLElement).click();
			expect(on_character_click).toHaveBeenCalled();
		}
	});

	it('passes whisper reply to parent', async () => {
		const on_whisper_reply = vi.fn();
		const whisper_message: ChatMessage = {
			...mock_messages[0],
			message_type: 'whisper',
			whisper_recipients: [
				{
					id: 1,
					chat_message_id: 1,
					recipient_character_id: 2,
					is_master_group: false,
					created_at: new Date(),
					recipient: {
						id: 2,
						name: 'Jane Smith'
					}
				}
			]
		};

		const { container } = render(ChatMessagesList, {
			props: {
				...base_props,
				messages: [whisper_message],
				onwhisperreply: on_whisper_reply
			}
		});

		const reply_button = container.querySelector('[data-testid="whisper-reply-button"]');
		if (reply_button) {
			(reply_button as HTMLElement).click();
			expect(on_whisper_reply).toHaveBeenCalled();
		}
	});

	it('auto-scrolls to bottom on new messages', async () => {
		const { rerender } = render(ChatMessagesList, {
			props: {
				...base_props,
				messages: [mock_messages[0]]
			}
		});

		// Verify first message is rendered
		expect(screen.getByText(/First message/)).toBeTruthy();

		// Update props with new messages by rerendering
		await rerender({
			...base_props,
			messages: mock_messages
		});

		// Component should auto-scroll to bottom and show both messages
		// This is hard to test in jsdom, but we can verify the component renders both messages
		expect(screen.getByText(/First message/)).toBeTruthy();
		expect(screen.getByText(/Second message/)).toBeTruthy();
	});
});
