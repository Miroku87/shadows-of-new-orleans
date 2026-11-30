/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import ChatMessage from '$lib/components/chat/chat_message.svelte';
import type { ChatMessage as ChatMessageType } from '$lib/types/chat';
import { characterManager } from '$lib/managers/character_manager.svelte';
import type { PrivateCharacter } from '$lib/types/character';
import type { Location } from '$lib/types/locations';

describe('ChatMessage Component', () => {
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

	const mock_character: PrivateCharacter = {
		id: 2,
		name: 'Current User',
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

	const base_message: ChatMessageType = {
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
	};

	let get_character_spy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		get_character_spy = vi.spyOn(characterManager, 'getCharacter');
		get_character_spy.mockReturnValue(mock_character);
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('renders PUBLIC message with white background', () => {
		const { container } = render(ChatMessage, {
			props: {
				message: base_message,
				location: mock_location
			}
		});

		const message_element = container.querySelector('.chat-message.public');
		expect(message_element).toBeTruthy();
	});

	it('renders whisper with yellow background', () => {
		const whisper_message: ChatMessageType = {
			...base_message,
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
						name: 'Jane Doe'
					}
				}
			]
		};

		const { container } = render(ChatMessage, {
			props: {
				message: whisper_message,
				location: mock_location
			}
		});

		const message_element = container.querySelector('.chat-message.whisper');
		expect(message_element).toBeTruthy();
	});

	it('renders master note with red background', () => {
		const master_note: ChatMessageType = {
			...base_message,
			message_type: 'master_note'
		};

		const { container } = render(ChatMessage, {
			props: {
				message: master_note,
				location: mock_location
			}
		});

		const message_element = container.querySelector('.chat-message.master-note');
		expect(message_element).toBeTruthy();
	});

	it('formats timestamp correctly', () => {
		const { container } = render(ChatMessage, {
			props: {
				message: base_message,
				location: mock_location
			}
		});

		// Should show time in HH:mm format (timestamp element should exist)
		const timestamp = container.querySelector('.message-timestamp');
		expect(timestamp).toBeTruthy();
		expect(timestamp?.textContent).toMatch(/\d{2}:\d{2}/);
	});

	it('renders character avatar when present', () => {
		const message_with_avatar: ChatMessageType = {
			...base_message,
			character: {
				id: 1,
				name: 'John Doe',
				profile_thumbnail: 'https://example.com/avatar.jpg'
			}
		};

		const { container } = render(ChatMessage, {
			props: {
				message: message_with_avatar,
				location: mock_location
			}
		});

		const avatar = container.querySelector('.character-avatar');
		expect(avatar).toBeTruthy();
		expect(avatar?.getAttribute('src')).toBe('https://example.com/avatar.jpg');
	});

	it('renders avatar placeholder when no thumbnail', () => {
		const { container } = render(ChatMessage, {
			props: {
				message: base_message,
				location: mock_location
			}
		});

		const avatar_placeholder = container.querySelector('.character-avatar-placeholder');
		expect(avatar_placeholder).toBeTruthy();
		// Should show first letter of name
		expect(avatar_placeholder?.textContent).toBe('J');
	});

	it('shows "Messaggio eliminato" for soft-deleted messages', () => {
		// Mock character as master to see deleted messages
		get_character_spy.mockReturnValue({
			...mock_character,
			is_master: true
		});

		const deleted_message: ChatMessageType = {
			...base_message,
			status: 'deleted'
		};

		const { container } = render(ChatMessage, {
			props: {
				message: deleted_message,
				location: mock_location
			}
		});

		expect(screen.getByText(/Messaggio eliminato/i)).toBeTruthy();
		const message_element = container.querySelector('.chat-message.deleted');
		expect(message_element).toBeTruthy();
	});

	it('renders dice rolls when present', () => {
		const message_with_dice: ChatMessageType = {
			...base_message,
			dice_rolls: [
				{
					id: 1,
					chat_message_id: 1,
					ability_id: null,
					dice_sides: 20,
					dice_roll_result: 15,
					ability_skill_modifier: 0,
					ability_skill_name: null,
					ability_level_modifier: null,
					extra_modifier: 0,
					total: 15,
					status: 'valid',
					visible_for_players: true,
					created_at: new Date()
				}
			]
		};

		const { container } = render(ChatMessage, {
			props: {
				message: message_with_dice,
				location: mock_location
			}
		});

		// Check that the dice roll container is present
		const dice_rolls_container = container.querySelector('.dice-rolls-container');
		expect(dice_rolls_container).toBeTruthy();

		// Check that the result value is displayed
		const result_value = container.querySelector('.dice-result-value');
		expect(result_value).toBeTruthy();
		expect(result_value?.textContent).toBe('15');

		// Check that the dice formula contains d20
		const formula = container.querySelector('.dice-formula');
		expect(formula?.textContent).toContain('d20');
	});

	it('renders character tag when present', () => {
		const message_with_tag: ChatMessageType = {
			...base_message,
			character_tag: 'Angry'
		};

		render(ChatMessage, {
			props: {
				message: message_with_tag,
				location: mock_location
			}
		});

		expect(screen.getByText(/Angry/)).toBeTruthy();
	});

	it('renders message tag when present', () => {
		const message_with_tag: ChatMessageType = {
			...base_message,
			message_tag: 'Action scene'
		};

		render(ChatMessage, {
			props: {
				message: message_with_tag,
				location: mock_location
			}
		});

		expect(screen.getByText(/Action scene/)).toBeTruthy();
	});

	it('calls oncharacterclick when character name clicked', () => {
		const on_character_click = vi.fn();

		const { container } = render(ChatMessage, {
			props: {
				message: base_message,
				location: mock_location,
				oncharacterclick: on_character_click
			}
		});

		const character_name = container.querySelector('.character-name');
		expect(character_name).toBeTruthy();

		(character_name as HTMLElement)?.click();
		expect(on_character_click).toHaveBeenCalledWith({ id: 1, name: 'John Doe' });
	});

	it('calls onwhisperreply when whisper reply clicked', () => {
		const on_whisper_reply = vi.fn();
		const whisper_message: ChatMessageType = {
			...base_message,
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
						name: 'Jane Doe'
					}
				}
			]
		};

		const { container } = render(ChatMessage, {
			props: {
				message: whisper_message,
				location: mock_location,
				onwhisperreply: on_whisper_reply
			}
		});

		const reply_button = container.querySelector('#reply-whisper-btn-1');
		expect(reply_button).toBeTruthy();

		(reply_button as HTMLElement)?.click();
		// Should include sender (1) and recipient (2)
		expect(on_whisper_reply).toHaveBeenCalledWith([1, 2]);
	});

	it('highlights message when current character is mentioned', () => {
		const message_with_mention: ChatMessageType = {
			...base_message,
			character_id: 1,
			message: 'Hey @Current User@ how are you?',
			character: {
				id: 1,
				name: 'John Doe',
				profile_thumbnail: null
			}
		};

		const { container } = render(ChatMessage, {
			props: {
				message: message_with_mention,
				location: mock_location
			}
		});

		// Should have mentioned class
		const message_element = container.querySelector('.chat-message.mentioned');
		expect(message_element).toBeTruthy();
	});

	it('renders offgame_note with smaller text style', () => {
		const offgame_note: ChatMessageType = {
			...base_message,
			message_type: 'offgame_note'
		};

		const { container } = render(ChatMessage, {
			props: {
				message: offgame_note,
				location: mock_location
			}
		});

		const message_element = container.querySelector('.chat-message.offgame-note');
		expect(message_element).toBeTruthy();
	});

	it('shows whisper recipients list', () => {
		const whisper_message: ChatMessageType = {
			...base_message,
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
						name: 'Jane Doe'
					}
				},
				{
					id: 2,
					chat_message_id: 1,
					recipient_character_id: 3,
					is_master_group: false,
					created_at: new Date(),
					recipient: {
						id: 3,
						name: 'Bob Smith'
					}
				}
			]
		};

		render(ChatMessage, {
			props: {
				message: whisper_message,
				location: mock_location
			}
		});

		expect(screen.getByText(/Jane Doe/)).toBeTruthy();
		expect(screen.getByText(/Bob Smith/)).toBeTruthy();
	});

	it('hides dice_roll_only message when all dice rolls are hidden for players', () => {
		// Mock as player
		get_character_spy.mockReturnValue(mock_character);

		const dice_roll_only_message: ChatMessageType = {
			...base_message,
			message_type: 'dice_roll_only',
			message: '',
			dice_rolls: [
				{
					id: 1,
					chat_message_id: 1,
					ability_id: null,
					dice_sides: 20,
					dice_roll_result: 15,
					ability_skill_modifier: 0,
					ability_skill_name: null,
					ability_level_modifier: null,
					extra_modifier: 0,
					total: 15,
					status: 'valid',
					visible_for_players: false,
					created_at: new Date()
				},
				{
					id: 2,
					chat_message_id: 1,
					ability_id: null,
					dice_sides: 6,
					dice_roll_result: 3,
					ability_skill_modifier: 0,
					ability_skill_name: null,
					ability_level_modifier: null,
					extra_modifier: 0,
					total: 3,
					status: 'valid',
					visible_for_players: false,
					created_at: new Date()
				}
			]
		};

		const { container } = render(ChatMessage, {
			props: {
				message: dice_roll_only_message,
				location: mock_location
			}
		});

		// Message should not be rendered at all
		const message_element = container.querySelector('.chat-message');
		expect(message_element).toBeNull();
	});

	it('shows dice_roll_only message when all dice rolls are hidden but user is master', () => {
		// Mock as master
		get_character_spy.mockReturnValue({
			...mock_character,
			is_master: true
		});

		const dice_roll_only_message: ChatMessageType = {
			...base_message,
			message_type: 'dice_roll_only',
			message: '',
			dice_rolls: [
				{
					id: 1,
					chat_message_id: 1,
					ability_id: null,
					dice_sides: 20,
					dice_roll_result: 15,
					ability_skill_modifier: 0,
					ability_skill_name: null,
					ability_level_modifier: null,
					extra_modifier: 0,
					total: 15,
					status: 'valid',
					visible_for_players: false,
					created_at: new Date()
				}
			]
		};

		const { container } = render(ChatMessage, {
			props: {
				message: dice_roll_only_message,
				location: mock_location
			}
		});

		// Master should see the message
		const message_element = container.querySelector('.chat-message');
		expect(message_element).toBeTruthy();
	});

	it('shows dice_roll_only message when at least one dice roll is visible for players', () => {
		// Mock as player
		get_character_spy.mockReturnValue(mock_character);

		const dice_roll_only_message: ChatMessageType = {
			...base_message,
			message_type: 'dice_roll_only',
			message: '',
			dice_rolls: [
				{
					id: 1,
					chat_message_id: 1,
					ability_id: null,
					dice_sides: 20,
					dice_roll_result: 15,
					ability_skill_modifier: 0,
					ability_skill_name: null,
					ability_level_modifier: null,
					extra_modifier: 0,
					total: 15,
					status: 'valid',
					visible_for_players: false,
					created_at: new Date()
				},
				{
					id: 2,
					chat_message_id: 1,
					ability_id: null,
					dice_sides: 6,
					dice_roll_result: 3,
					ability_skill_modifier: 0,
					ability_skill_name: null,
					ability_level_modifier: null,
					extra_modifier: 0,
					total: 3,
					status: 'valid',
					visible_for_players: true,
					created_at: new Date()
				}
			]
		};

		const { container } = render(ChatMessage, {
			props: {
				message: dice_roll_only_message,
				location: mock_location
			}
		});

		// Message should be visible because at least one roll is visible
		const message_element = container.querySelector('.chat-message');
		expect(message_element).toBeTruthy();
	});

	it('hides dice_roll_only_whisper message when all dice rolls are hidden for players', () => {
		// Mock as player
		get_character_spy.mockReturnValue(mock_character);

		const dice_roll_only_whisper_message: ChatMessageType = {
			...base_message,
			message_type: 'dice_roll_only_whisper',
			message: '',
			whisper_recipients: [
				{
					id: 1,
					chat_message_id: 1,
					recipient_character_id: 2,
					is_master_group: false,
					created_at: new Date(),
					recipient: {
						id: 2,
						name: 'Jane Doe'
					}
				}
			],
			dice_rolls: [
				{
					id: 1,
					chat_message_id: 1,
					ability_id: null,
					dice_sides: 20,
					dice_roll_result: 15,
					ability_skill_modifier: 0,
					ability_skill_name: null,
					ability_level_modifier: null,
					extra_modifier: 0,
					total: 15,
					status: 'valid',
					visible_for_players: false,
					created_at: new Date()
				}
			]
		};

		const { container } = render(ChatMessage, {
			props: {
				message: dice_roll_only_whisper_message,
				location: mock_location
			}
		});

		// Message should not be rendered at all
		const message_element = container.querySelector('.chat-message');
		expect(message_element).toBeNull();
	});

	it('shows public message with text even when all dice rolls are hidden for players', () => {
		// Mock as player
		get_character_spy.mockReturnValue(mock_character);

		const public_message_with_hidden_rolls: ChatMessageType = {
			...base_message,
			message_type: 'public',
			message: 'This is a public message with hidden rolls',
			dice_rolls: [
				{
					id: 1,
					chat_message_id: 1,
					ability_id: null,
					dice_sides: 20,
					dice_roll_result: 15,
					ability_skill_modifier: 0,
					ability_skill_name: null,
					ability_level_modifier: null,
					extra_modifier: 0,
					total: 15,
					status: 'valid',
					visible_for_players: false,
					created_at: new Date()
				}
			]
		};

		const { container } = render(ChatMessage, {
			props: {
				message: public_message_with_hidden_rolls,
				location: mock_location
			}
		});

		// Message should be visible (shows text, but dice rolls will be hidden by dice_roll_display component)
		const message_element = container.querySelector('.chat-message');
		expect(message_element).toBeTruthy();
		expect(screen.getByText(/This is a public message with hidden rolls/)).toBeTruthy();
	});
});
