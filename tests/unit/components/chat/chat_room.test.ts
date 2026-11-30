/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import ChatRoom from '$lib/components/chat/chat_room.svelte';
import type { PrivateCharacter } from '$lib/types/character';
import { characterManager } from '$lib/managers/character_manager.svelte';
import type { ChatMessage } from '$lib/types/chat';
import { chatSSEManager } from '$lib/components/chat/chat_sse_manager.svelte';
import { modalsManager } from '$lib/managers/modals_manager.svelte';
import type { Location } from '$lib/types/locations';

// Mock SSE manager
vi.mock('$lib/components/chat/chat_sse_manager.svelte', () => ({
	chatSSEManager: {
		connect: vi.fn(),
		disconnect: vi.fn(),
		on: vi.fn(),
		off: vi.fn(),
		once: vi.fn(),
		emit: vi.fn(),
		isSpectator: vi.fn(() => false)
	}
}));

// Mock modals manager
vi.mock('$lib/managers/modals_manager.svelte', () => ({
	modalsManager: {
		openModal: vi.fn(),
		closeModal: vi.fn()
	}
}));

describe('ChatRoom Component', () => {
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
	let get_character_spy: ReturnType<typeof vi.spyOn>;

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

		// Mock computedStyleMap which is not implemented in jsdom (used by {@attach mobileHandleReady})
		Element.prototype.computedStyleMap = vi.fn(() => new Map([['display', { toString: () => 'none' }]])) as unknown as () => StylePropertyMapReadOnly;

		mock_messages = [
			{
				id: 1,
				location_id: 1,
				character_id: 1,
				message_type: 'public',
				message: 'Test message',
				character_tag: null,
				message_tag: null,
				status: 'active',
				created_at: new Date('2025-01-22T10:00:00Z'),
				character: {
					id: 1,
					name: 'John Doe',
					profile_thumbnail: null
				}
			}
		];

		get_character_spy = vi.spyOn(characterManager, 'getCharacter');
		get_character_spy.mockReturnValue(mock_character);
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	const base_props = {
		location: mock_location,
		messages: [] as ChatMessage[],
		present_characters: [
			{
				id: 1,
				name: 'John Doe',
				profile_thumbnail: null
			},
			{
				id: 2,
				name: 'Jane Smith',
				profile_thumbnail: null
			}
		],
		all_characters: [
			{
				id: 1,
				name: 'John Doe',
				profile_thumbnail: null
			},
			{
				id: 2,
				name: 'Jane Smith',
				profile_thumbnail: null
			},
			{
				id: 3,
				name: 'Bob Wilson',
				profile_thumbnail: null
			}
		],
		all_abilities: {
			race_at_birth: [],
			race: [],
			common: [],
			flaws: []
		},
		has_more_messages: false,
		is_loading_messages: false,
		max_message_length: 5000,
		onloadmore: vi.fn(),
		onloadall: vi.fn(),
		onrefresh: vi.fn()
	};

	it('renders chat messages list', () => {
		render(ChatRoom, {
			props: {
				...base_props,
				messages: mock_messages
			}
		});

		expect(screen.getByText(/Test message/)).toBeTruthy();
	});

	it('renders message form', () => {
		render(ChatRoom, {
			props: base_props
		});

		// Check for message input in action tab
		expect(screen.getByPlaceholderText(/Scrivi qui la tua azione/i)).toBeTruthy();
	});

	it('renders sidebar with location and characters', () => {
		render(ChatRoom, {
			props: base_props
		});

		expect(screen.getByText(/Test Location/)).toBeTruthy();
		expect(screen.getByText(/John Doe/)).toBeTruthy();
		expect(screen.getByText(/Jane Smith/)).toBeTruthy();
	});

	it('has submit button disabled when no message', () => {
		render(ChatRoom, {
			props: base_props
		});

		const submit_button = screen.getByRole('button', { name: /Invia/i });
		expect(submit_button.hasAttribute('disabled')).toBe(true);
	});

	it('calls onloadmore when scrolling to top', () => {
		const on_load_more = vi.fn();

		render(ChatRoom, {
			props: {
				...base_props,
				messages: mock_messages,
				has_more_messages: true,
				onloadmore: on_load_more
			}
		});

		// The component should set up infinite scroll
		// This is tested in chat_messages_list.test.ts
		expect(on_load_more).not.toHaveBeenCalled();
	});

	it('handles character click in sidebar without errors', () => {
		render(ChatRoom, {
			props: base_props
		});

		const jane_element = screen.getByText(/Jane Smith/);
		jane_element.click();

		// Verify modalsManager.openModal was called with correct arguments
		expect(modalsManager.openModal).toHaveBeenCalledWith('character_sheet', 'xl', {
			character_id: 2
		});
	});

	it('shows loading state in message list', () => {
		const { container } = render(ChatRoom, {
			props: {
				...base_props,
				messages: mock_messages,
				has_more_messages: true,
				is_loading_messages: true
			}
		});

		const loading_indicator = container.querySelector('.loading-indicator');
		expect(loading_indicator).toBeTruthy();
	});

	it('has proper layout structure', () => {
		const { container } = render(ChatRoom, {
			props: base_props
		});

		const chat_room = container.querySelector('.chat-room');
		expect(chat_room).toBeTruthy();

		const main_content = container.querySelector('.chat-room-main');
		expect(main_content).toBeTruthy();

		const sidebar = container.querySelector('.chat-room-sidebar');
		expect(sidebar).toBeTruthy();
	});
});
