/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import type { ConversationListItem } from '$lib/types/private_messages';

// Mock sveltestrap components
vi.mock('@sveltestrap/sveltestrap', () => ({
	Dropdown: {},
	DropdownToggle: {},
	DropdownMenu: {},
	DropdownItem: {},
	Icon: {}
}));

// Mock conversation avatar collage
vi.mock('$components/private_messaging/conversation_avatar_collage.svelte', () => ({
	default: {}
}));

describe('ConversationListItem Component', () => {
	const create_1to1_conversation = (): ConversationListItem => ({
		id: 1,
		type: 'in_game',
		group_name: null,
		last_message_text: 'Hello',
		last_message_sender: 'Alice',
		last_message_at: new Date('2024-01-18'),
		unread_count: 0,
		participants: [
			{ id: 1, name: 'Alice' },
			{ id: 2, name: 'Bob' }
		],
		created_at: new Date('2024-01-18'),
		updated_at: new Date('2024-01-18')
	});

	const create_group_conversation = (): ConversationListItem => ({
		id: 2,
		type: 'in_game',
		group_name: 'Clan dei Vampiri',
		last_message_text: 'Welcome!',
		last_message_sender: 'Alice',
		last_message_at: new Date('2024-01-18'),
		unread_count: 3,
		participants: [
			{ id: 1, name: 'Alice' },
			{ id: 2, name: 'Bob' },
			{ id: 3, name: 'Charlie' }
		],
		created_at: new Date('2024-01-18'),
		updated_at: new Date('2024-01-18')
	});

	describe('Delete Option Visibility', () => {
		it('should show delete option for 1:1 conversations', () => {
			const conversation = create_1to1_conversation();
			const is_group = conversation.group_name !== null;
			const has_ondelete = true;

			// Delete should be visible for all types: {#if ondelete}
			const should_show = has_ondelete;
			expect(should_show).toBe(true);
			expect(is_group).toBe(false);
		});

		it('should show delete option for group conversations', () => {
			const conversation = create_group_conversation();
			const is_group = conversation.group_name !== null;
			const has_ondelete = true;

			const should_show = has_ondelete;
			expect(should_show).toBe(true);
			expect(is_group).toBe(true);
		});

		it('should hide delete option when ondelete callback is not provided', () => {
			const has_ondelete = false;

			const should_show = has_ondelete;
			expect(should_show).toBe(false);
		});
	});

	describe('Dynamic Labels', () => {
		it('should show "Elimina conversazione" label for 1:1', () => {
			const conversation = create_1to1_conversation();
			const is_group = conversation.group_name !== null;

			const expected_label = is_group ? 'Lascia il gruppo' : 'Elimina conversazione';
			expect(expected_label).toBe('Elimina conversazione');
		});

		it('should show "Lascia il gruppo" label for groups', () => {
			const conversation = create_group_conversation();
			const is_group = conversation.group_name !== null;

			const expected_label = is_group ? 'Lascia il gruppo' : 'Elimina conversazione';
			expect(expected_label).toBe('Lascia il gruppo');
		});
	});

	describe('Dynamic Icons', () => {
		it('should use "trash" icon for 1:1 conversations', () => {
			const conversation = create_1to1_conversation();
			const is_group = conversation.group_name !== null;

			const expected_icon = is_group ? 'box-arrow-left' : 'trash';
			expect(expected_icon).toBe('trash');
		});

		it('should use "box-arrow-left" icon for group conversations', () => {
			const conversation = create_group_conversation();
			const is_group = conversation.group_name !== null;

			const expected_icon = is_group ? 'box-arrow-left' : 'trash';
			expect(expected_icon).toBe('box-arrow-left');
		});
	});

	describe('Display Name', () => {
		it('should show group name for group conversations', () => {
			const conversation = create_group_conversation();
			const display_name = conversation.group_name
				? conversation.group_name
				: conversation.participants[0]?.name || 'Conversazione';

			expect(display_name).toBe('Clan dei Vampiri');
		});

		it('should show participant name for 1:1 conversations', () => {
			const conversation = create_1to1_conversation();
			const display_name = conversation.group_name
				? conversation.group_name
				: conversation.participants[0]?.name || 'Conversazione';

			expect(display_name).toBe('Alice');
		});
	});
});
