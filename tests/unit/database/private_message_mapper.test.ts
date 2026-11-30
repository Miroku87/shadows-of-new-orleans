import { describe, it, expect } from 'vitest';
import {
	mapToConversationListItem,
	conversationDetailsToListItem
} from '$lib/database/mappers/private_message_mapper';

describe('private_message_mapper', () => {
	const current_character_id = 1;

	const base_conversation = {
		id: 10,
		type: 'in_game',
		group_name: 'Group',
		created_at: new Date('2024-01-01'),
		updated_at: new Date('2024-01-02')
	};

	const participants = [
		{ character_id: 1, character_name: 'Alice', unread_count: 0 },
		{ character_id: 2, character_name: 'Bob', unread_count: 3 }
	];

	describe('mapToConversationListItem', () => {
		it('should strip HTML from the last message preview', () => {
			const last_message = {
				message: '<p><strong>Ciao</strong> a tutti</p>',
				sender_name: 'Bob'
			};

			const item = mapToConversationListItem(
				base_conversation,
				participants,
				last_message,
				current_character_id
			);

			expect(item.last_message_text).toBe('Ciao a tutti');
			expect(item.last_message_sender).toBe('Bob');
		});

		it('should yield an empty preview when there is no last message', () => {
			const item = mapToConversationListItem(
				base_conversation,
				participants,
				null,
				current_character_id
			);

			expect(item.last_message_text).toBe('');
		});

		it('should exclude the current character from the participants list', () => {
			const item = mapToConversationListItem(
				base_conversation,
				participants,
				null,
				current_character_id
			);

			expect(item.participants.map((p) => p.id)).toEqual([2]);
		});
	});

	describe('conversationDetailsToListItem', () => {
		it('should strip HTML from the last message of a details object', () => {
			const conversation = {
				id: 10,
				type: 'in_game',
				group_name: 'Group',
				unread_count: 0,
				created_at: new Date('2024-01-01'),
				updated_at: new Date('2024-01-02'),
				participants: [
					{ id: 1, name: 'Alice' },
					{ id: 2, name: 'Bob' }
				],
				messages: [
					{
						id: 1,
						sender: { id: 2, name: 'Bob' },
						message: '<em>Ultimo</em> messaggio'
					}
				]
			};

			const item = conversationDetailsToListItem(conversation, current_character_id);

			expect(item.last_message_text).toBe('Ultimo messaggio');
		});
	});
});
