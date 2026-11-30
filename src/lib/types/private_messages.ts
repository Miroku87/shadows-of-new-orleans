/**
 * Types for private messaging system
 */

export type PrivateMessageType = 'in_game' | 'off_game';
export type ReportStatus = 'pending' | 'reviewed' | 'dismissed';

/**
 * Minimal character info for display
 */
export interface MinimalCharacter {
	id: number;
	name: string;
}

/**
 * Conversation list item for datatable display
 */
export interface ConversationListItem {
	id: number;
	type: PrivateMessageType;
	group_name: string | null;
	participants: MinimalCharacter[];
	unread_count: number;
	last_message_sender: string;
	last_message_text: string;
	last_message_at: Date;
	created_at: Date;
	updated_at: Date;
}

/**
 * Full conversation details with messages and participant info
 */
export interface ConversationDetails {
	id: number;
	type: PrivateMessageType;
	group_name: string | null;
	participants: MinimalCharacter[];
	messages: PrivateMessage[];
	unread_count: number;
	created_by: MinimalCharacter;
	created_at: Date;
	updated_at: Date;
}

/**
 * Single private message
 */
export interface PrivateMessage {
	id: number;
	conversation_id: number;
	sender: MinimalCharacter;
	message: string;
	reply_to: {
		id: number;
		message: string;
		sender_name: string;
	} | null;
	created_at: Date;
}

/**
 * Message report with all details
 */
export interface MessageReport {
	id: number;
	message_id: number;
	message: PrivateMessage;
	reported_by: MinimalCharacter;
	reason: string;
	status: ReportStatus;
	reviewed_by: MinimalCharacter | null;
	reviewed_at: Date | null;
	notes: string | null;
	created_at: Date;
}

/**
 * Form data for creating a new conversation
 */
export interface CreateConversationFormData {
	type: PrivateMessageType;
	group_name?: string;
	message?: string;
	recipient_ids: number[];
}

/**
 * Form data for sending a message
 */
export interface SendMessageFormData {
	message: string;
	reply_to_message_id?: number;
}

/**
 * Form data for reporting a message
 */
export interface ReportMessageFormData {
	reason: string;
}

/**
 * SSE event for new message
 */
export interface NewMessageSSEEvent {
	conversation_id: number;
	message: PrivateMessage;
	unread_counts: {
		in_game: number;
		off_game: number;
		total: number;
	};
}

/**
 * SSE event for unread count update
 */
export interface UnreadCountUpdateSSEEvent {
	in_game: number;
	off_game: number;
	total: number;
}

/**
 * SSE event for conversation update
 */
export interface ConversationUpdatedSSEEvent {
	conversation_id: number;
}

/**
 * Union type for all SSE events
 */
export type PrivateMessageSSEEvent = NewMessageSSEEvent | UnreadCountUpdateSSEEvent | ConversationUpdatedSSEEvent;
