// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-02-19
//

/** Available options for threads per page in the board section view */
export const BOARD_THREADS_PER_PAGE_OPTIONS = [10, 50, 100] as const;

/** Default number of threads displayed per page */
export const BOARD_DEFAULT_THREADS_PER_PAGE = 10;

/** Number of messages displayed per page in a thread view */
export const BOARD_MESSAGES_PER_PAGE = 20;

/** Maximum number displayed in unread badges (shows "99+" beyond this) */
export const BOARD_MAX_UNREAD_BADGE_DISPLAY = 99;

/** Default list of allowed HTML tags in board messages */
export const BOARD_ALLOWED_HTML_TAGS_DEFAULT = [
	'p', 'br', 'strong', 'em', 'u', 'span',
	'ul', 'ol', 'li',
	'h1', 'h2', 'h3',
	'img', 'blockquote', 'a'
] as const;
