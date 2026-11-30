// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-02-19
//

import type {
	BoardSection,
	BoardSectionResponse,
	BoardCharacterInfo,
	BoardBreadcrumb,
	BoardThread,
	BoardThreadListItem,
	BoardThreadDetailResponse,
	BoardMessage,
	BoardMessageResponse
} from '$lib/types/board';

/**
 * Maps a board section entity to a BoardSectionResponse with enriched data
 */
export const mapToSectionResponse = (
	section: BoardSection,
	options: {
		allowed_characters: number[];
		moderator_characters: BoardCharacterInfo[];
		notifications_enabled: boolean;
		unread_count: number;
		thread_count?: number;
		breadcrumb?: BoardBreadcrumb;
		subsections?: BoardSectionResponse[];
	}
): BoardSectionResponse => ({
	...section,
	allowed_characters: options.allowed_characters,
	moderator_characters: options.moderator_characters,
	notifications_enabled: options.notifications_enabled,
	unread_count: options.unread_count,
	thread_count: options.thread_count,
	breadcrumb: options.breadcrumb,
	subsections: options.subsections
});

/**
 * Maps a character DB row to minimal BoardCharacterInfo
 */
export const mapToCharacterInfo = (row: {
	id: number;
	name: string;
	profile_image: string | null;
	profile_thumbnail: string | null;
	role: string;
}): BoardCharacterInfo => ({
	id: row.id,
	name: row.name,
	profile_image: row.profile_image,
	profile_thumbnail: row.profile_thumbnail,
	role: row.role as BoardCharacterInfo['role']
});

/**
 * Maps a board thread entity to a BoardThreadListItem with enriched data
 */
export const mapToThreadListItem = (
	thread: BoardThread,
	options: {
		author: BoardCharacterInfo | null;
		unread_count: number;
		last_message_preview: string | null;
		notifications_enabled: boolean;
	}
): BoardThreadListItem => ({
	id: thread.id,
	title: thread.title,
	is_pinned: thread.is_pinned,
	pin_order: thread.pin_order,
	status: thread.status,
	created_at: thread.created_at,
	last_message_at: thread.last_message_at,
	author: options.author,
	unread_count: options.unread_count,
	last_message_preview: options.last_message_preview,
	notifications_enabled: options.notifications_enabled
});

/**
 * Maps a board thread entity to a BoardThreadDetailResponse with full data
 */
export const mapToThreadDetail = (
	thread: BoardThread,
	options: {
		messages: BoardMessageResponse[];
		breadcrumb: BoardBreadcrumb;
		is_moderator: boolean;
		allowed_characters: number[];
		total_messages: number;
		page: number;
		per_page: number;
		edit_time_limit_seconds: number;
	}
): BoardThreadDetailResponse => ({
	thread,
	messages: options.messages,
	breadcrumb: options.breadcrumb,
	is_moderator: options.is_moderator,
	allowed_characters: options.allowed_characters,
	total_messages: options.total_messages,
	page: options.page,
	per_page: options.per_page,
	edit_time_limit_seconds: options.edit_time_limit_seconds
});

/**
 * Maps a board message entity to a BoardMessageResponse with enriched data
 */
export const mapToMessageResponse = (
	message: BoardMessage,
	options: {
		author: BoardCharacterInfo | null;
		is_author_moderator: boolean;
		quoted_message?: {
			id: number;
			message_html: string;
			author: BoardCharacterInfo | null;
		};
	}
): BoardMessageResponse => ({
	id: message.id,
	thread_id: message.thread_id,
	message_html: message.message_html,
	quoted_message_id: message.quoted_message_id,
	is_first_message: message.is_first_message,
	status: message.status,
	created_at: message.created_at,
	edited_at: message.edited_at,
	author: options.author,
	is_author_moderator: options.is_author_moderator,
	quoted_message: options.quoted_message
});
