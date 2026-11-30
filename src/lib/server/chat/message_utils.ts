// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import type { MessageType } from '$lib/types/chat';
import { MESSAGE_TYPE } from '$lib/types/chat';

/**
 * Minimal recipient shape required to evaluate whisper visibility.
 * Mirrors the relevant subset of WhisperRecipient while accepting the
 * looser nullable typing emitted by the repository layer.
 */
interface WhisperRecipientVisibility {
	recipient_character_id: number | null;
	is_master_group: boolean | null;
}

/**
 * Minimal chat message shape required to evaluate whisper visibility.
 */
interface ChatMessageVisibility {
	message_type: MessageType;
	character_id: number;
	whisper_recipients?: WhisperRecipientVisibility[];
}

/**
 * Clean message text by removing special prefixes
 */
export const cleanMessageText = (message: string, message_type: MessageType): string => {
	if (message_type === MESSAGE_TYPE.OFFGAME_NOTE && message.trim().startsWith('+')) {
		return message.trim().substring(1).trim();
	}
	return message;
};

/**
 * Determine whether a viewer is allowed to see a single chat message.
 * Whispers (including master group whispers) are restricted to the sender,
 * the explicit recipients, and masters/admins.
 */
export const canViewChatMessage = (
	message: ChatMessageVisibility,
	viewer_character_id: number,
	viewer_is_master: boolean
): boolean => {
	const is_whisper =
		message.message_type === MESSAGE_TYPE.WHISPER ||
		message.message_type === MESSAGE_TYPE.DICE_ROLL_ONLY_WHISPER;

	if (!is_whisper) {
		return true;
	}

	if (viewer_is_master) {
		return true;
	}

	if (message.character_id === viewer_character_id) {
		return true;
	}

	if (message.whisper_recipients && message.whisper_recipients.length > 0) {
		return message.whisper_recipients.some(
			(recipient) =>
				!recipient.is_master_group &&
				recipient.recipient_character_id === viewer_character_id
		);
	}

	return false;
};

/**
 * Filter a list of chat messages keeping only those visible to the viewer.
 */
export const filterVisibleChatMessages = <T extends ChatMessageVisibility>(
	messages: T[],
	viewer_character_id: number,
	viewer_is_master: boolean
): T[] => {
	return messages.filter((message) =>
		canViewChatMessage(message, viewer_character_id, viewer_is_master)
	);
};
