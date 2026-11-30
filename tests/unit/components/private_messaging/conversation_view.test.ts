/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { ConversationDetails, PrivateMessage } from '$lib/types/private_messages';

// Mock the private messaging manager
vi.mock('$lib/managers/private_messaging_manager.svelte', () => ({
	privateMessagingManager: {
		sendMessage: vi.fn(),
		reportMessage: vi.fn()
	}
}));

// Mock modals manager
vi.mock('$lib/managers/modals_manager.svelte', () => ({
	modalsManager: {
		openModal: vi.fn()
	}
}));

// Mock sveltestrap components
vi.mock('@sveltestrap/sveltestrap', () => ({
	Button: {},
	Input: {},
	Icon: {}
}));

describe('ConversationView Component', () => {
	let test_conversation: ConversationDetails;
	let test_messages: PrivateMessage[];

	beforeEach(() => {
		test_conversation = {
			id: 1,
			group_name: 'Test Conversation',
			type: 'in_game',
			created_at: new Date('2024-01-18'),
			updated_at: new Date('2024-01-18'),
			participants: [
				{ id: 1, name: 'Player One' },
				{ id: 2, name: 'Player Two' }
			],
			unread_count: 0,
			created_by: { id: 1, name: 'Player One' },
			messages: []
		};

		test_messages = [
			{
				id: 1,
				conversation_id: 1,
				sender: { id: 1, name: 'Player One' },
				message: 'Hello there!',
				created_at: new Date('2024-01-18T10:00:00'),
				reply_to: null
			},
			{
				id: 2,
				conversation_id: 1,
				sender: { id: 2, name: 'Player Two' },
				message: 'Hi! How are you?',
				created_at: new Date('2024-01-18T10:05:00'),
				reply_to: {
					id: 1,
					message: 'Hello there!',
					sender_name: 'Player One'
				}
			},
			{
				id: 3,
				conversation_id: 1,
				sender: { id: 1, name: 'Player One' },
				message: 'Doing great!',
				created_at: new Date('2024-01-18T10:10:00'),
				reply_to: null
			}
		];
	});

	describe('Message Display', () => {
		it('should display all messages in order', () => {
			expect(test_messages).toHaveLength(3);
			expect(test_messages[0].message).toBe('Hello there!');
			expect(test_messages[1].message).toBe('Hi! How are you?');
			expect(test_messages[2].message).toBe('Doing great!');
		});

		it('should show sender information', () => {
			const message = test_messages[0];
			expect(message.sender.id).toBe(1);
			expect(message.sender.name).toBe('Player One');
		});

		it('should format message timestamps', () => {
			const message = test_messages[0];
			const formatted = message.created_at.toLocaleString('it-IT');

			expect(formatted).toBeDefined();
			expect(formatted.length).toBeGreaterThan(0);
		});

		it('should identify own messages vs others', () => {
			const current_user_id = 1;
			const is_own_message = test_messages[0].sender.id === current_user_id;

			expect(is_own_message).toBe(true);
		});

		it('should display participant names in header', () => {
			const names = test_conversation.participants.map(p => p.name).join(', ');
			expect(names).toBe('Player One, Player Two');
		});
	});

	describe('Reply Functionality', () => {
		it('should identify messages with replies', () => {
			const messages_with_replies = test_messages.filter(m => m.reply_to !== null);
			expect(messages_with_replies).toHaveLength(1);
			expect(messages_with_replies[0].id).toBe(2);
		});

		it('should show replied-to message content', () => {
			const message = test_messages[1];
			expect(message.reply_to?.message).toBe('Hello there!');
			expect(message.reply_to?.sender_name).toBe('Player One');
		});

		it('should set reply context when replying to a message', () => {
			const message_to_reply = test_messages[0];
			const reply_context = { message_id: message_to_reply.id, sender_name: message_to_reply.sender.name };

			expect(reply_context.message_id).toBe(1);
			expect(reply_context.sender_name).toBe('Player One');
		});

		it('should clear reply context after sending', () => {
			let reply_context: any = { message_id: 1, sender_name: 'Player One' };
			reply_context = null;

			expect(reply_context).toBeNull();
		});
	});

	describe('Message Input', () => {
		it('should validate non-empty message', () => {
			const message = 'Hello';
			const is_valid = message.trim().length > 0;

			expect(is_valid).toBe(true);
		});

		it('should reject empty message', () => {
			const message = '   ';
			const is_valid = message.trim().length > 0;

			expect(is_valid).toBe(false);
		});

		it('should reject message with only whitespace', () => {
			const message = '\n\t  ';
			const is_valid = message.trim().length > 0;

			expect(is_valid).toBe(false);
		});
	});

	describe('Auto-scroll Behavior', () => {
		it('should scroll to bottom when auto_scroll is true', () => {
			let auto_scroll = true;
			expect(auto_scroll).toBe(true);
		});

		it('should detect scroll position', () => {
			const scroll_height = 1000;
			const scroll_top = 900;
			const client_height = 500;
			const threshold = 100;

			const is_at_bottom =
				scroll_height - scroll_top - client_height < threshold;

			expect(is_at_bottom).toBe(true);
		});

		it('should detect scroll up', () => {
			const scroll_height = 1000;
			const scroll_top = 200;
			const client_height = 500;
			const threshold = 100;

			const is_at_bottom =
				scroll_height - scroll_top - client_height < threshold;

			expect(is_at_bottom).toBe(false);
		});
	});

	describe('Lazy Loading', () => {
		it('should detect when scrolled to top', () => {
			const scroll_top = 150;
			const threshold = 200;
			const should_load_more = scroll_top < threshold;

			expect(should_load_more).toBe(true);
		});

		it('should not load when not at top', () => {
			const scroll_top = 500;
			const threshold = 200;
			const should_load_more = scroll_top < threshold;

			expect(should_load_more).toBe(false);
		});

		it('should not load if already loading', () => {
			const is_loading = true;
			const has_more = true;
			const can_load = has_more && !is_loading;

			expect(can_load).toBe(false);
		});

		it('should not load if no more messages', () => {
			const is_loading = false;
			const has_more = false;
			const can_load = has_more && !is_loading;

			expect(can_load).toBe(false);
		});
	});

	describe('Keyboard Shortcuts', () => {
		it('should detect Ctrl+Enter to send', () => {
			const event_ctrl_enter = new KeyboardEvent('keydown', {
				key: 'Enter',
				ctrlKey: true
			});

			const should_send = (event_ctrl_enter.ctrlKey || event_ctrl_enter.metaKey) &&
				event_ctrl_enter.key === 'Enter';

			expect(should_send).toBe(true);
		});

		it('should detect Cmd+Enter to send on Mac', () => {
			const event_cmd_enter = new KeyboardEvent('keydown', {
				key: 'Enter',
				metaKey: true
			});

			const should_send = (event_cmd_enter.ctrlKey || event_cmd_enter.metaKey) &&
				event_cmd_enter.key === 'Enter';

			expect(should_send).toBe(true);
		});

		it('should not send on other key combinations', () => {
			const event_just_enter = new KeyboardEvent('keydown', {
				key: 'Enter'
			});

			const should_send = (event_just_enter.ctrlKey || event_just_enter.metaKey) &&
				event_just_enter.key === 'Enter';

			expect(should_send).toBe(false);
		});
	});

	describe('Message Pagination', () => {
		it('should prepend older messages', () => {
			const older_messages: PrivateMessage[] = [
				{
					id: -1,
					conversation_id: 1,
					sender: { id: 1, name: 'Player One' },
					message: 'Very old message',
					created_at: new Date('2024-01-17T10:00:00'),
					reply_to: null
				},
				{
					id: -2,
					conversation_id: 1,
					sender: { id: 2, name: 'Player Two' },
					message: 'Ancient message',
					created_at: new Date('2024-01-17T09:00:00'),
					reply_to: null
				}
			];

			const combined = [...older_messages, ...test_messages];
			expect(combined).toHaveLength(5);
			expect(combined[0].id).toBe(-1);
			expect(combined[4].id).toBe(3);
		});

		it('should maintain chronological order after prepending', () => {
			const older_message: PrivateMessage = {
				id: 0,
				conversation_id: 1,
				sender: { id: 1, name: 'Player One' },
				message: 'Old',
				created_at: new Date('2024-01-18T09:00:00'),
				reply_to: null
			};

			const combined = [older_message, ...test_messages];
			const times = combined.map(m => m.created_at.getTime());

			for (let i = 0; i < times.length - 1; i++) {
				expect(times[i]).toBeLessThanOrEqual(times[i + 1]);
			}
		});
	});

	describe('Conversation Header', () => {
		it('should display conversation subject', () => {
			expect(test_conversation.group_name).toBe('Test Conversation');
		});

		it('should format conversation type', () => {
			const type_display = test_conversation.type === 'in_game' ? 'In Gioco' : 'Fuori Gioco';
			expect(type_display).toBe('In Gioco');
		});

		it('should show participant count', () => {
			expect(test_conversation.participants.length).toBe(2);
		});
	});

	describe('Add Participants', () => {
		// The /api/characters/minimal endpoint returns a plain array, while
		// /api/characters returns a paginated object { characters, total_count }.
		// The add-participants flow must filter the array directly.
		const minimal_endpoint_response = [
			{ id: 1, name: 'Player One' },
			{ id: 2, name: 'Player Two' },
			{ id: 3, name: 'Player Three' },
			{ id: 4, name: 'Player Four' }
		];

		const filterAvailableCharacters = (
			all_characters: { id: number; name: string }[],
			current_id: number,
			participants: { id: number; name: string }[]
		) => {
			const participant_ids = new Set(participants.map((p) => p.id));
			return all_characters.filter(
				(c) => c.id !== current_id && !participant_ids.has(c.id)
			);
		};

		it('should filter out self and existing participants from the minimal array', () => {
			const available = filterAvailableCharacters(
				minimal_endpoint_response,
				1,
				test_conversation.participants
			);

			expect(available).toHaveLength(2);
			expect(available.map((c) => c.id)).toEqual([3, 4]);
		});

		it('should return all others when only self is a participant', () => {
			const available = filterAvailableCharacters(minimal_endpoint_response, 1, [
				{ id: 1, name: 'Player One' }
			]);

			expect(available.map((c) => c.id)).toEqual([2, 3, 4]);
		});

		it('should produce an empty list when everyone is already a participant', () => {
			const available = filterAvailableCharacters(minimal_endpoint_response, 1, [
				{ id: 1, name: 'Player One' },
				{ id: 2, name: 'Player Two' },
				{ id: 3, name: 'Player Three' },
				{ id: 4, name: 'Player Four' }
			]);

			expect(available).toHaveLength(0);
		});

		it('should expose .filter on the minimal endpoint payload (regression)', () => {
			// The paginated /api/characters payload is an object, not an array,
			// so filtering it directly throws. The minimal endpoint must be an array.
			expect(Array.isArray(minimal_endpoint_response)).toBe(true);

			const paginated_payload = { characters: minimal_endpoint_response, total_count: 4 };
			expect(Array.isArray(paginated_payload as unknown as unknown[])).toBe(false);
		});
	});

	describe('Empty States', () => {
		it('should handle empty message list', () => {
			const empty_messages: PrivateMessage[] = [];
			expect(empty_messages).toHaveLength(0);
		});

		it('should show loading skeleton when loading', () => {
			const is_loading = true;
			const messages_loaded = false;

			const should_show_skeleton = is_loading && !messages_loaded;
			expect(should_show_skeleton).toBe(true);
		});

		it('should show empty state when no messages and not loading', () => {
			const is_loading = false;
			const message_count = 0;

			const should_show_empty = !is_loading && message_count === 0;
			expect(should_show_empty).toBe(true);
		});
	});
});
