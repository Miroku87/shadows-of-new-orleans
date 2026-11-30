// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

/**
 * SSE Event types for real-time chat updates
 */
export type SSEEventType =
	| 'connected'
	| 'keep-alive'
	| 'new_message'
	| 'message_deleted'
	| 'dice_roll_canceled'
	| 'character_writing'
	| 'character_left'
	| 'character_joined'
	| 'character_activity_changed'
	| 'xp_gained'
	| 'force_disconnect';

/**
 * SSE Event type constants for type-safe event broadcasting
 */
export const SSE_EVENT = {
	CONNECTED: 'connected' as SSEEventType,
	KEEP_ALIVE: 'keep-alive' as SSEEventType,
	NEW_MESSAGE: 'new_message' as SSEEventType,
	MESSAGE_DELETED: 'message_deleted' as SSEEventType,
	DICE_ROLL_CANCELED: 'dice_roll_canceled' as SSEEventType,
	CHARACTER_WRITING: 'character_writing' as SSEEventType,
	CHARACTER_LEFT: 'character_left' as SSEEventType,
	CHARACTER_JOINED: 'character_joined' as SSEEventType,
	CHARACTER_ACTIVITY_CHANGED: 'character_activity_changed' as SSEEventType,
	XP_GAINED: 'xp_gained' as SSEEventType,
	FORCE_DISCONNECT: 'force_disconnect' as SSEEventType
} as const;

/**
 * Payload interfaces for presence events with versioning metadata
 */
export interface CharacterJoinedPayload {
	character: {
		id: number;
		name: string;
		profile_thumbnail: string | null;
	};
	connection_id?: string;
	sequence?: number;
	timestamp?: number;
	connected_at?: string;
}

export interface CharacterLeftPayload {
	character_id: number;
	connection_id?: string;
	sequence?: number;
	timestamp?: number;
}

/**
 * Custom internal events (not SSE events)
 */
export const SSE_CUSTOM_EVENTS = {
	DISCONNECTED_FROM_LOCATION: 'disconnected_from_location',
	FORCE_DISCONNECT: 'force_disconnect'
} as const;
