// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-02-19
//

import {
	BOARD_THREAD_TITLE_MAX_LENGTH,
	BOARD_EDIT_TIME_LIMIT,
	BOARD_REPORTS_SECTION_ID,
	BOARD_ALLOWED_HTML_TAGS
} from '$env/static/private';

/**
 * Get board configuration from environment variables
 */
export const getBoardConfig = () => ({
	thread_title_max_length: parseInt(BOARD_THREAD_TITLE_MAX_LENGTH || '50'),
	edit_time_limit_seconds: parseInt(BOARD_EDIT_TIME_LIMIT || '300'),
	reports_section_id: BOARD_REPORTS_SECTION_ID ? parseInt(BOARD_REPORTS_SECTION_ID) : null,
	allowed_html_tags: BOARD_ALLOWED_HTML_TAGS
		? BOARD_ALLOWED_HTML_TAGS.split(',').map(t => t.trim())
		: null
});

export type BoardConfig = ReturnType<typeof getBoardConfig>;
