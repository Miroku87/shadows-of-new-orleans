/**
 * Mapper functions for private messaging
 */

import type { ConversationListItem, PrivateMessage, MinimalCharacter } from '$lib/types/private_messages';
import { MAX_PARTICIPANTS_DISPLAY_LENGTH } from '$lib/config/private_messaging';
import { htmlToPlainText } from '$lib/utils/html';

/**
 * Elide text to maximum length
 */
const elideText = (text: string, maxLength: number): string => {
	return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
};

/**
 * Map database row to ConversationListItem
 */
export const mapToConversationListItem = (
	conversation: any,
	participants: any[],
	last_message: any,
	current_character_id: number
): ConversationListItem => {
	const participant = participants.find((p) => p.character_id === current_character_id);
	const other_participants = participants.filter((p) => p.character_id !== current_character_id);

	return {
		id: conversation.id,
		type: conversation.type,
		group_name: conversation.group_name,
		participants: other_participants.map((p) => ({
			id: p.character_id,
			name: p.character_name
		})),
		unread_count: participant?.unread_count || 0,
		last_message_text: last_message?.message ? htmlToPlainText(last_message.message) : '',
		last_message_sender: last_message?.sender_name || '',
		last_message_at: conversation.updated_at,
		created_at: conversation.created_at,
		updated_at: conversation.updated_at
	};
};

/**
 * Map database row to PrivateMessage
 */
export const mapToPrivateMessage = (message: any): PrivateMessage => {
	return {
		id: message.id,
		conversation_id: message.conversation_id,
		sender: message.sender_character_id
			? {
				id: message.sender_character_id,
				name: message.sender_name
			}
			: {
				id: 0,
				name: 'Sistema'
			},
		message: message.message,
		reply_to: message.reply_to_message_id
			? {
				id: message.reply_to_message_id,
				message: message.reply_to_message_text,
				sender_name: message.reply_to_sender_name
			}
			: null,
		created_at: message.created_at
	};
};

/**
 * Map database row to MinimalCharacter
 */
export const mapToMinimalCharacter = (character: any): MinimalCharacter => {
	return {
		id: character.id,
		name: character.name
	};
};

/**
 * Convert ConversationDetails to ConversationListItem for list display
 */
export const conversationDetailsToListItem = (
	conversation: any,
	current_character_id: number
): ConversationListItem => {
	const participants = (conversation.participants || []) as MinimalCharacter[];
	const messages = (conversation.messages || []) as any[];
	const last_message = messages.length > 0 ? messages[messages.length - 1] : null;

	return {
		id: conversation.id,
		type: conversation.type,
		group_name: conversation.group_name,
		participants: participants.filter((p: MinimalCharacter) => p.id !== current_character_id),
		unread_count: conversation.unread_count || 0,
		last_message_text: last_message?.message ? htmlToPlainText(last_message.message) : '',
		last_message_sender: last_message?.sender.name || '',
		last_message_at: conversation.updated_at,
		created_at: conversation.created_at,
		updated_at: conversation.updated_at
	};
};
