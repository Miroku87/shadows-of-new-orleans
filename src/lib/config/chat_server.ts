// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import {
	CHAT_MESSAGES_PER_PAGE,
	CHAT_HISTORY_HOURS,
	CHAT_IDLE_MINUTES,
	CHAT_CONNECTION_INACTIVITY_MINUTES,
	CHAT_PRESENCE_REMOVAL_HOURS,
	CHAT_DEFAULT_MAX_MESSAGE_LENGTH,
	CHAT_MAX_SPECIAL_STRINGS,
	CHAT_MAX_ITEM_USES_PER_MESSAGE,
	CHAT_SEND_MAX_RETRIES,
	CHAT_SEND_RETRY_DELAY_MS
} from '$env/static/private';

/**
 * Get chat configuration from environment variables
 */
export const getChatConfig = () => ({
	messages_per_page: parseInt(CHAT_MESSAGES_PER_PAGE || '10'),
	history_hours: parseInt(CHAT_HISTORY_HOURS || '3'),
	idle_minutes: parseInt(CHAT_IDLE_MINUTES || '30'),
	connection_inactivity_minutes: parseInt(CHAT_CONNECTION_INACTIVITY_MINUTES || '60'),
	presence_removal_hours: parseInt(CHAT_PRESENCE_REMOVAL_HOURS || '12'),
	default_max_message_length: parseInt(CHAT_DEFAULT_MAX_MESSAGE_LENGTH || '5000'),
	max_special_strings: parseInt(CHAT_MAX_SPECIAL_STRINGS || '50'),
	max_item_uses_per_message: parseInt(CHAT_MAX_ITEM_USES_PER_MESSAGE || '10'),
	send_max_retries: parseInt(CHAT_SEND_MAX_RETRIES || '3'),
	send_retry_delay_ms: parseInt(CHAT_SEND_RETRY_DELAY_MS || '1000')
});

export type ChatConfig = ReturnType<typeof getChatConfig>;