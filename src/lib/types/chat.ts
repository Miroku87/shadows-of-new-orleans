// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import type { Snippet } from 'svelte';
import type { Location, LocationGroup } from '$lib/types/locations';

/**
 * Message types available in chat
 */
export type MessageType =
	| 'public'
	| 'offgame_note'
	| 'whisper'
	| 'master_note'
	| 'dice_roll_only'
	| 'dice_roll_only_whisper';

/**
 * Message type constants for type-safe comparisons
 */
export const MESSAGE_TYPE = {
	PUBLIC: 'public' as MessageType,
	OFFGAME_NOTE: 'offgame_note' as MessageType,
	WHISPER: 'whisper' as MessageType,
	MASTER_NOTE: 'master_note' as MessageType,
	DICE_ROLL_ONLY: 'dice_roll_only' as MessageType,
	DICE_ROLL_ONLY_WHISPER: 'dice_roll_only_whisper' as MessageType
} as const;

/**
 * Message status
 */
export type MessageStatus = 'active' | 'deleted';

/**
 * Message status constants
 */
export const MESSAGE_STATUS = {
	ACTIVE: 'active' as MessageStatus,
	DELETED: 'deleted' as MessageStatus
} as const;

/**
 * Dice roll status
 */
export type DiceRollStatus = 'valid' | 'canceled';

/**
 * Dice roll status constants
 */
export const DICE_ROLL_STATUS = {
	VALID: 'valid' as DiceRollStatus,
	CANCELED: 'canceled' as DiceRollStatus
} as const;

/**
 * Activity status for character presence
 */
export type ActivityStatus = 'online' | 'idle' | 'offline';

/**
 * Activity status constants
 */
export const ACTIVITY_STATUS = {
	ONLINE: 'online' as ActivityStatus,
	IDLE: 'idle' as ActivityStatus,
	OFFLINE: 'offline' as ActivityStatus
} as const;

/**
 * Chat room layout modes
 */
export type ChatLayoutMode =
	| 'standard'
	| 'enlarged'
	| 'side-by-side-left'
	| 'side-by-side-right'
	| 'compacted';

/**
 * Special string types in messages
 */
export type SpecialStringType = 'dialogue' | 'ability' | 'item' | 'mention' | 'free_tag';


/**
 * Chat message data
 */
export interface ChatMessage {
	id: number;
	location_id: number;
	character_id: number;
	message_type: MessageType;
	message: string;
	character_tag: string | null;
	message_tag: string | null;
	status: MessageStatus;
	created_at: Date;

	// Relations (populated by backend)
	character?: {
		id: number;
		name: string;
		profile_thumbnail: string | null;
	};
	dice_rolls?: DiceRoll[];
	item_usages?: ItemUsage[];
	whisper_recipients?: WhisperRecipient[];
}

/**
 * Response payload returned by the paginated messages GET endpoint
 */
export interface PaginatedMessagesResponse {
	success: boolean;
	data: {
		messages: ChatMessage[];
		has_more: boolean;
	};
}

/**
 * Dice roll data
 */
export interface DiceRoll {
	id: number;
	chat_message_id: number;
	ability_id: number | null;
	dice_sides: number;
	dice_roll_result: number;
	ability_skill_modifier: number;
	ability_skill_name: string | null;
	ability_level_modifier: number | null;
	extra_modifier: number;
	total: number;
	status: DiceRollStatus;
	visible_for_players: boolean;
	created_at: Date;

	// Relations (populated by backend)
	ability?: {
		id: number;
		name: string;
		type: string;
		level: number;
		use_type: string;
	};
}

/**
 * Item usage data
 */
export interface ItemUsage {
	id: number;
	chat_message_id: number;
	character_item_id: number | null;
	item_name: string;
	quantity_used: number;
	created_at: Date;
}

/**
 * Location master note data
 */
export interface LocationMasterNote {
	id: number;
	location_id: number;
	note: string;
	character_id: number; // Character who created the note
	starts_at: Date;
	expires_at: Date | null;
	created_at: Date;

	// Relations (populated by backend)
	creator?: {
		id: number;
		name: string;
	};
}

/**
 * Character presence data
 */
export interface CharacterPresence {
	id: number;
	character_id: number;
	location_id: number;
	last_activity_at: Date;
	entered_at: Date;
	created_at: Date;
	updated_at: Date;

	// Relations (populated by backend)
	character?: {
		id: number;
		name: string;
		profile_thumbnail: string | null;
		role: 'admin' | 'player' | 'master';
	};

	// Computed fields (populated by frontend or backend)
	activity_status?: ActivityStatus;
	is_writing?: boolean;
}

/**
 * Whisper recipient data
 */
export interface WhisperRecipient {
	id: number;
	chat_message_id: number;
	recipient_character_id: number | null;
	is_master_group: boolean;
	created_at: Date;

	// Relations (populated by backend)
	recipient?: {
		id: number;
		name: string;
	};
}

/**
 * Parsed special string in message
 */
export interface ParsedSpecialString {
	type: SpecialStringType;
	raw: string; // Original text with delimiters
	content: string; // Content without delimiters
	start_index: number;
	end_index: number;
	is_valid: boolean;
	validation_error?: string;

	// Type-specific data
	ability_id?: number;
	item_id?: number;
	character_id?: number;
}

/**
 * Form data for sending a message
 */
export interface SendMessageFormData {
	message_type: MessageType;
	message?: string; // Optional: if empty with dice_rolls, becomes dice_roll_only
	character_tag?: string;
	message_tag?: string;
	whisper_recipients?: number[]; // character IDs
	is_master_group_whisper?: boolean;
	dice_rolls?: DiceRollFormData[];
}

/**
 * Form data for a dice roll
 */
export interface DiceRollFormData {
	dice_sides: number;
	ability_id: number | null; // null for pure dice roll
	ability_skill_override?: string;
	skill_name?: string;
	extra_modifier: number;
	visible_for_players: boolean;
}

/**
 * SSE event types
 */
export type SSEEventType =
	| 'new_message'
	| 'message_deleted'
	| 'dice_roll_canceled'
	| 'character_joined'
	| 'character_writing'
	| 'character_activity_changed';

/**
 * SSE event data
 */
export interface SSEEvent {
	type: SSEEventType;
	data: unknown; // Depends on event type
	timestamp: Date;
}

/**
 * Chat room sidebar props
 */
export interface ChatRoomSidebarProps {
	location: Location;
	master_notes: LocationMasterNote[];
	characters_present: CharacterPresence[];
	current_character_id: number;
	current_character_role: 'admin' | 'player' | 'master';
	oncharacterclick: (character_id: number) => void;
	onexporthtml: (start_time?: Date) => void;
	onexportpdf?: (start_time?: Date) => void;
}

/**
 * Chat message component props
 */
export interface ChatMessageProps {
	message: ChatMessage;
	current_character_id: number;
	current_character_role: 'admin' | 'player' | 'master';
	oncharacterclick: (character_id: number) => void;
	onwhisperreply: (recipients: number[]) => void;
	oncanceldiceroll: (dice_roll_id: number) => void;
}

/**
 * Message form component props
 */
export interface MessageFormProps {
	location_id: number;
	current_character_id: number;
	current_character_role: 'admin' | 'player' | 'master';
	character_abilities: Array<{ id: number; name: string; type: string }>;
	character_items: Array<{ id: number; name: string; quantity: number; is_consumable: boolean }>;
	characters_in_location: Array<{ id: number; name: string }>;
	max_message_length: number;
	onsend: (data: SendMessageFormData) => Promise<void>;
}

// ===== REPOSITORY DATA TYPES =====

/**
 * Dice roll data for creating a message
 */
export interface CreateDiceRollData {
	ability_id: number | null;
	dice_sides: number;
	dice_roll_result: number;
	ability_skill_modifier: number;
	ability_skill_name: string | null;
	ability_level_modifier: number | null;
	extra_modifier: number;
	total: number;
	visible_for_players: boolean;
}

/**
 * Item usage data for creating a message
 */
export interface CreateItemUsageData {
	character_item_id: number | null;
	item_name: string;
	quantity_used: number;
}

/**
 * Whisper recipient data for creating a message
 */
export interface CreateWhisperRecipientData {
	recipient_character_id: number | null;
	is_master_group: boolean;
}

/**
 * Data for creating a new chat message
 */
export interface CreateChatMessageData {
	location_id: number;
	character_id: number;
	message_type: MessageType;
	message: string;
	character_tag?: string | null;
	message_tag?: string | null;
	dice_rolls?: CreateDiceRollData[];
	item_usages?: CreateItemUsageData[];
	whisper_recipients?: CreateWhisperRecipientData[];
}

/**
 * Data for creating a new location master note
 */
export interface CreateLocationMasterNoteData {
	location_id: number;
	note: string;
	character_id: number;
	starts_at: Date;
	expires_at?: Date | null;
}

/**
 * Data for updating a location master note
 */
export interface UpdateLocationMasterNoteData {
	note?: string;
	starts_at?: Date;
	expires_at?: Date | null;
}

/**
 * Payload for bulk updating location master notes
 */
export interface UpdateLocationMasterNotesPayload {
	notes_to_create: Omit<LocationMasterNote, 'id' | 'created_at' | 'creator'>[];
	notes_to_update: LocationMasterNote[];
	notes_to_delete: number[];
}

// ===== VALIDATION AND PARSING TYPES =====

/**
 * Validation error
 */
export interface ValidationError {
	field: string;
	message: string;
	code: string;
}

/**
 * Validation result
 */
export interface ValidationResult<T = unknown> {
	valid: boolean;
	data?: T;
	errors: ValidationError[];
}

/**
 * Special string match in message text
 */
export interface SpecialStringMatch {
	type: SpecialStringType;
	raw: string;
	content: string;
	start_index: number;
	end_index: number;
}

/**
 * Sanitiezed ability special string
 */
export interface SanitizedAbilitySpecialString {
	id: number;
	name: string;
	skill_override?: string;
}

/**
 * Validated special string with additional data
 */
export interface ValidatedSpecialString extends SpecialStringMatch {
	is_valid: boolean;
	validation_error?: string;
	ability_id?: number;
	ability_skill_override?: string;
	item_id?: number;
	character_id?: number;
}

/**
 * Result of parsing special strings from message
 */
export interface ParseSpecialStringsResult {
	dialogue_strings: ValidatedSpecialString[];
	ability_strings: ValidatedSpecialString[];
	item_strings: ValidatedSpecialString[];
	mention_strings: ValidatedSpecialString[];
	free_tag_strings: ValidatedSpecialString[];
	all_valid: boolean;
	total_count: number;
	errors: ValidationError[];
}

/**
 * Ability modifier calculation result
 */
export interface AbilityModifierResult {
	skill_modifier: number;
	skill_name: string;
	level_modifier: number | null;
	ability_name: string;
	ability_type: string;
}

/**
 * Result of dice roll calculation
 */
export interface DiceRollResult {
	dice_sides: number;
	dice_roll_result: number;
	ability_skill_modifier: number;
	ability_skill_name: string | null;
	ability_level_modifier: number | null;
	extra_modifier: number;
	total: number;
	ability_id: number | null;
	ability_name?: string;
}

/**
 * Item usage check result
 */
export interface ItemUsageCheck {
	item_id: number;
	item_name: string;
	available_quantity: number;
	requested_quantity: number;
	can_use: boolean;
	error?: string;
}
