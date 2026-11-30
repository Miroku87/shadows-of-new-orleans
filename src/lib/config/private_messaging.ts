/**
 * Configuration for private messaging system
 */

// Default view when opening messaging modal
export const DEFAULT_VIEW: 'in_game' | 'off_game' = 'in_game';

// Default message type when opening from character sheet/list
export const DEFAULT_MESSAGE_TYPE_FROM_EXTERNAL: 'in_game' | 'off_game' = 'off_game';

// Maximum length for participant names display before eliding
export const MAX_PARTICIPANTS_DISPLAY_LENGTH = 50;

// Pagination
export const CONVERSATIONS_PER_PAGE = 20;
export const MESSAGES_PER_PAGE = 50;

// Validation
export const MIN_GROUP_NAME_LENGTH = 3;
export const MAX_GROUP_NAME_LENGTH = 100;
export const MIN_PARTICIPANTS_FOR_GROUP = 2;
export const MIN_MESSAGE_LENGTH = 1;
export const MAX_MESSAGE_LENGTH = 5000;
export const MIN_REPORT_REASON_LENGTH = 10;
export const MAX_REPORT_REASON_LENGTH = 1000;

// Allowed HTML tags for private messages (same rich set as the board)
export const PRIVATE_MESSAGE_ALLOWED_HTML_TAGS = [
	'p', 'br', 'strong', 'em', 'u', 'span',
	'ul', 'ol', 'li',
	'h1', 'h2', 'h3',
	'img', 'blockquote', 'a'
] as const;

// UI
export const CONVERSATION_LIST_REFRESH_INTERVAL = 30000; // 30 seconds
export const UNREAD_BADGE_MAX_DISPLAY = 99; // Show "99+" for counts > 99

// Colors for tabs
export const IN_GAME_COLOR = 'primary';
export const OFF_GAME_COLOR = 'secondary';

// SSE
export const SSE_HEARTBEAT_INTERVAL = 30000; // 30 seconds
export const SSE_RECONNECT_DELAY = 5000; // 5 seconds
