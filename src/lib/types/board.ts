// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-02-19
//

// ===== ENUM TYPES AND CONSTANTS =====

/**
 * Board section types
 */
export type BoardSectionType = 'macrosection' | 'subsection';

/**
 * Board section type constants for type-safe comparisons
 */
export const BOARD_SECTION_TYPE = {
	MACROSECTION: 'macrosection' as BoardSectionType,
	SUBSECTION: 'subsection' as BoardSectionType
} as const;

/**
 * Board thread status
 */
export type BoardThreadStatus = 'active' | 'deleted';

/**
 * Board thread status constants
 */
export const BOARD_THREAD_STATUS = {
	ACTIVE: 'active' as BoardThreadStatus,
	DELETED: 'deleted' as BoardThreadStatus
} as const;

/**
 * Board message status
 */
export type BoardMessageStatus = 'active' | 'edited' | 'deleted';

/**
 * Board message status constants
 */
export const BOARD_MESSAGE_STATUS = {
	ACTIVE: 'active' as BoardMessageStatus,
	EDITED: 'edited' as BoardMessageStatus,
	DELETED: 'deleted' as BoardMessageStatus
} as const;

/**
 * Board SSE event types
 */
export type BoardSSEEventType = 'new_message' | 'unread_count_update';

/**
 * Board SSE event type constants
 */
export const BOARD_SSE_EVENT = {
	NEW_MESSAGE: 'new_message' as BoardSSEEventType,
	UNREAD_COUNT_UPDATE: 'unread_count_update' as BoardSSEEventType
} as const;

// ===== ENTITY INTERFACES =====

/**
 * Board section (macrosection or subsection)
 */
export interface BoardSection {
	id: number;
	type: BoardSectionType;
	parent_id: number | null;
	title: string;
	display_order: number;
	created_at: Date;
	updated_at: Date;
}

/**
 * Board thread
 */
export interface BoardThread {
	id: number;
	section_id: number;
	author_character_id: number | null;
	title: string;
	is_pinned: boolean;
	pin_order: number | null;
	status: BoardThreadStatus;
	created_at: Date;
	updated_at: Date;
	last_message_at: Date;
}

/**
 * Board message (first message of thread or reply)
 */
export interface BoardMessage {
	id: number;
	thread_id: number;
	author_character_id: number | null;
	message_html: string;
	quoted_message_id: number | null;
	is_first_message: boolean;
	status: BoardMessageStatus;
	created_at: Date;
	edited_at: Date | null;
	deleted_at: Date | null;
}

/**
 * Minimal character info for board display
 */
export interface BoardCharacterInfo {
	id: number;
	name: string;
	profile_image: string | null;
	profile_thumbnail: string | null;
	role: 'admin' | 'player' | 'master';
}

// ===== API PAYLOAD INTERFACES =====

/**
 * Payload for creating a board section
 */
export interface CreateSectionPayload {
	type: BoardSectionType;
	parent_id?: number;
	title: string;
	allowed_character_ids?: number[];
	moderator_character_ids?: number[];
	notifications_enabled?: boolean;
}

/**
 * Payload for updating a board section
 */
export interface UpdateSectionPayload {
	title?: string;
	allowed_character_ids?: number[];
	moderator_character_ids?: number[];
}

/**
 * Payload for creating a board thread
 */
export interface CreateThreadPayload {
	section_id: number;
	title: string;
	message: string;
	is_pinned?: boolean;
	allowed_character_ids?: number[];
	notifications_enabled?: boolean;
}

/**
 * Payload for updating a board thread
 */
export interface UpdateThreadPayload {
	title?: string;
	message?: string;
	is_pinned?: boolean;
	allowed_character_ids?: number[];
}

/**
 * Payload for creating a reply to a thread
 */
export interface CreateReplyPayload {
	message: string;
	quoted_message_id?: number;
}

/**
 * Payload for updating a reply
 */
export interface UpdateReplyPayload {
	message: string;
	quoted_message_id?: number | null;
}

/**
 * Payload for updating section or subsection order
 */
export interface UpdateOrderPayload {
	type?: BoardSectionType;
	parent_id?: number | null;
	order: number[];
}

/**
 * Payload for updating pinned thread order
 */
export interface UpdatePinnedThreadOrderPayload {
	section_id: number;
	order: number[];
}

/**
 * Payload for reporting a message
 */
export interface ReportPayload {
	message_id: number;
	reason?: string;
}

/**
 * Payload for toggling notifications
 */
export interface ToggleNotificationsPayload {
	enabled: boolean;
}

// ===== API RESPONSE INTERFACES =====

/**
 * Breadcrumb data for navigation
 */
export interface BoardBreadcrumb {
	macrosection?: { id: number; title: string };
	subsection?: { id: number; title: string };
}

/**
 * Board section response (enriched with computed data)
 */
export interface BoardSectionResponse extends BoardSection {
	allowed_characters: number[];
	moderator_characters: BoardCharacterInfo[];
	notifications_enabled: boolean;
	unread_count: number;
	thread_count?: number;
	breadcrumb?: BoardBreadcrumb;
	subsections?: BoardSectionResponse[];
}

/**
 * Board thread item in a list
 */
export interface BoardThreadListItem {
	id: number;
	title: string;
	is_pinned: boolean;
	pin_order: number | null;
	status: BoardThreadStatus;
	created_at: Date;
	last_message_at: Date;
	author: BoardCharacterInfo | null;
	unread_count: number;
	last_message_preview: string | null;
	notifications_enabled: boolean;
}

/**
 * Board thread detail response
 */
export interface BoardThreadDetailResponse {
	thread: BoardThread;
	messages: BoardMessageResponse[];
	breadcrumb: BoardBreadcrumb;
	is_moderator: boolean;
	allowed_characters: number[];
	total_messages: number;
	page: number;
	per_page: number;
	edit_time_limit_seconds: number;
}

/**
 * Board message response (enriched with author info and quoted message)
 */
export interface BoardMessageResponse {
	id: number;
	thread_id: number;
	message_html: string;
	quoted_message_id: number | null;
	is_first_message: boolean;
	status: BoardMessageStatus;
	created_at: Date;
	edited_at: Date | null;
	author: BoardCharacterInfo | null;
	is_author_moderator: boolean;
	quoted_message?: {
		id: number;
		message_html: string;
		author: BoardCharacterInfo | null;
	};
}

/**
 * Paginated thread list response
 */
export interface PaginatedThreadsResponse {
	threads: BoardThreadListItem[];
	total_count: number;
	page: number;
	per_page: number;
}

/**
 * Board SSE event data for new messages
 */
export interface BoardSSENewMessageData {
	thread_id: number;
	thread_title: string;
	section_id: number;
	message_id: number;
	author: BoardCharacterInfo | null;
	message_preview: string;
}

/**
 * Board SSE event data for unread count updates
 */
export interface BoardSSEUnreadCountData {
	total_unread: number;
	section_unreads: Record<number, number>;
	thread_unreads: Record<number, number>;
}

// ===== REPOSITORY DATA TYPES =====

/**
 * Data for creating a board section in the repository
 */
export interface CreateSectionData {
	type: BoardSectionType;
	parent_id: number | null;
	title: string;
}

/**
 * Data for updating a board section in the repository
 */
export interface UpdateSectionData {
	title?: string;
}

/**
 * Data for creating a board thread in the repository
 */
export interface CreateThreadData {
	section_id: number;
	author_character_id: number;
	title: string;
	message_html: string;
	is_pinned?: boolean;
}

/**
 * Data for updating a board thread in the repository
 */
export interface UpdateThreadData {
	title?: string;
	is_pinned?: boolean;
	pin_order?: number | null;
}

/**
 * Data for creating a board message in the repository
 */
export interface CreateMessageData {
	thread_id: number;
	author_character_id: number;
	message_html: string;
	quoted_message_id?: number | null;
	is_first_message?: boolean;
}

/**
 * Data for updating a board message in the repository
 */
export interface UpdateMessageData {
	message_html?: string;
	quoted_message_id?: number | null;
}

/**
 * Options for querying threads in a section
 */
export interface FindThreadsOptions {
	page: number;
	per_page: number;
	search?: string;
	pinned_only?: boolean;
}
