// Board input validators -- pure validation functions for API payloads.
// These functions check structural validity (types, required fields, lengths)
// but NOT authorization (which is handled by permissions.ts).

import { BOARD_SECTION_TYPE } from '$lib/types/board';

/** Validation result -- either success or an error message */
export interface ValidationResult {
	valid: boolean;
	error: string | null;
}

const VALID: ValidationResult = { valid: true, error: null };

/** Create a failed validation result */
const invalid = (error: string): ValidationResult => ({ valid: false, error });

const SECTION_TITLE_MIN_LENGTH = 1;
const SECTION_TITLE_MAX_LENGTH = 100;

/**
 * Validate a CreateSectionPayload.
 * Checks: type is valid, title is non-empty and within bounds,
 * parent_id is required for subsections and forbidden for macrosections.
 */
export const validateCreateSectionPayload = (payload: unknown): ValidationResult => {
	if (!payload || typeof payload !== 'object') {
		return invalid('Payload is required');
	}

	const data = payload as Record<string, unknown>;

	if (!data.type || (data.type !== BOARD_SECTION_TYPE.MACROSECTION && data.type !== BOARD_SECTION_TYPE.SUBSECTION)) {
		return invalid('Type must be "macrosection" or "subsection"');
	}

	const title_result = validateTitle(data.title, SECTION_TITLE_MIN_LENGTH, SECTION_TITLE_MAX_LENGTH);
	if (!title_result.valid) {
		return title_result;
	}

	if (data.type === BOARD_SECTION_TYPE.SUBSECTION) {
		if (!data.parent_id || typeof data.parent_id !== 'number' || !Number.isInteger(data.parent_id) || data.parent_id <= 0) {
			return invalid('parent_id is required and must be a positive integer for subsections');
		}
	}

	if (data.type === BOARD_SECTION_TYPE.MACROSECTION && data.parent_id != null) {
		return invalid('parent_id must not be set for macrosections');
	}

	if (data.allowed_character_ids !== undefined) {
		const ids_result = validateIdArray(data.allowed_character_ids, 'allowed_character_ids');
		if (!ids_result.valid) {
			return ids_result;
		}
	}

	if (data.moderator_character_ids !== undefined) {
		const ids_result = validateIdArray(data.moderator_character_ids, 'moderator_character_ids');
		if (!ids_result.valid) {
			return ids_result;
		}
	}

	if (data.notifications_enabled !== undefined && typeof data.notifications_enabled !== 'boolean') {
		return invalid('notifications_enabled must be a boolean');
	}

	return VALID;
};

/**
 * Validate an UpdateSectionPayload.
 * At least one field must be provided.
 */
export const validateUpdateSectionPayload = (payload: unknown): ValidationResult => {
	if (!payload || typeof payload !== 'object') {
		return invalid('Payload is required');
	}

	const data = payload as Record<string, unknown>;

	const has_title = data.title !== undefined;
	const has_allowed = data.allowed_character_ids !== undefined;
	const has_moderators = data.moderator_character_ids !== undefined;

	if (!has_title && !has_allowed && !has_moderators) {
		return invalid('At least one field must be provided');
	}

	if (has_title) {
		const title_result = validateTitle(data.title, SECTION_TITLE_MIN_LENGTH, SECTION_TITLE_MAX_LENGTH);
		if (!title_result.valid) {
			return title_result;
		}
	}

	if (has_allowed) {
		const ids_result = validateIdArray(data.allowed_character_ids, 'allowed_character_ids');
		if (!ids_result.valid) {
			return ids_result;
		}
	}

	if (has_moderators) {
		const ids_result = validateIdArray(data.moderator_character_ids, 'moderator_character_ids');
		if (!ids_result.valid) {
			return ids_result;
		}
	}

	return VALID;
};

/**
 * Validate a CreateThreadPayload.
 * Checks: section_id, title length, message HTML validity.
 */
export const validateCreateThreadPayload = (
	payload: unknown,
	title_max_length: number
): ValidationResult => {
	if (!payload || typeof payload !== 'object') {
		return invalid('Payload is required');
	}

	const data = payload as Record<string, unknown>;

	if (!data.section_id || typeof data.section_id !== 'number' || !Number.isInteger(data.section_id) || data.section_id <= 0) {
		return invalid('section_id is required and must be a positive integer');
	}

	const title_result = validateTitle(data.title, SECTION_TITLE_MIN_LENGTH, title_max_length);
	if (!title_result.valid) {
		return title_result;
	}

	if (!data.message || typeof data.message !== 'string') {
		return invalid('Message is required');
	}

	const message_str = data.message.trim();
	if (message_str.length === 0) {
		return invalid('Message cannot be empty');
	}

	if (data.is_pinned !== undefined && typeof data.is_pinned !== 'boolean') {
		return invalid('is_pinned must be a boolean');
	}

	if (data.allowed_character_ids !== undefined) {
		const ids_result = validateIdArray(data.allowed_character_ids, 'allowed_character_ids');
		if (!ids_result.valid) {
			return ids_result;
		}
	}

	if (data.notifications_enabled !== undefined && typeof data.notifications_enabled !== 'boolean') {
		return invalid('notifications_enabled must be a boolean');
	}

	return VALID;
};

/**
 * Validate an UpdateThreadPayload.
 * At least one field must be provided.
 */
export const validateUpdateThreadPayload = (
	payload: unknown,
	title_max_length: number
): ValidationResult => {
	if (!payload || typeof payload !== 'object') {
		return invalid('Payload is required');
	}

	const data = payload as Record<string, unknown>;

	const has_title = data.title !== undefined;
	const has_message = data.message !== undefined;
	const has_pinned = data.is_pinned !== undefined;
	const has_allowed = data.allowed_character_ids !== undefined;

	if (!has_title && !has_message && !has_pinned && !has_allowed) {
		return invalid('At least one field must be provided');
	}

	if (has_title) {
		const title_result = validateTitle(data.title, SECTION_TITLE_MIN_LENGTH, title_max_length);
		if (!title_result.valid) {
			return title_result;
		}
	}

	if (has_message) {
		if (typeof data.message !== 'string') {
			return invalid('Message must be a string');
		}
		const message_str = (data.message as string).trim();
		if (message_str.length === 0) {
			return invalid('Message cannot be empty');
		}
	}

	if (has_pinned && typeof data.is_pinned !== 'boolean') {
		return invalid('is_pinned must be a boolean');
	}

	if (has_allowed) {
		const ids_result = validateIdArray(data.allowed_character_ids, 'allowed_character_ids');
		if (!ids_result.valid) {
			return ids_result;
		}
	}

	return VALID;
};

/**
 * Validate a CreateReplyPayload.
 * Checks: message HTML, optional quoted_message_id.
 */
export const validateCreateReplyPayload = (payload: unknown): ValidationResult => {
	if (!payload || typeof payload !== 'object') {
		return invalid('Payload is required');
	}

	const data = payload as Record<string, unknown>;

	if (!data.message || typeof data.message !== 'string') {
		return invalid('Message is required');
	}

	const message_str = data.message.trim();
	if (message_str.length === 0) {
		return invalid('Message cannot be empty');
	}

	if (data.quoted_message_id !== undefined && data.quoted_message_id !== null) {
		if (typeof data.quoted_message_id !== 'number' || !Number.isInteger(data.quoted_message_id) || data.quoted_message_id <= 0) {
			return invalid('quoted_message_id must be a positive integer');
		}
	}

	return VALID;
};

/**
 * Validate an UpdateReplyPayload.
 * Message is required.
 */
export const validateUpdateReplyPayload = (payload: unknown): ValidationResult => {
	if (!payload || typeof payload !== 'object') {
		return invalid('Payload is required');
	}

	const data = payload as Record<string, unknown>;

	if (!data.message || typeof data.message !== 'string') {
		return invalid('Message is required');
	}

	const message_str = data.message.trim();
	if (message_str.length === 0) {
		return invalid('Message cannot be empty');
	}

	if (data.quoted_message_id !== undefined && data.quoted_message_id !== null) {
		if (typeof data.quoted_message_id !== 'number' || !Number.isInteger(data.quoted_message_id) || data.quoted_message_id <= 0) {
			return invalid('quoted_message_id must be a positive integer');
		}
	}

	return VALID;
};

/**
 * Validate an UpdateOrderPayload (section reordering).
 * Checks: order is a non-empty array of positive integers.
 */
export const validateUpdateOrderPayload = (payload: unknown): ValidationResult => {
	if (!payload || typeof payload !== 'object') {
		return invalid('Payload is required');
	}

	const data = payload as Record<string, unknown>;

	if (data.type !== undefined && data.type !== BOARD_SECTION_TYPE.MACROSECTION && data.type !== BOARD_SECTION_TYPE.SUBSECTION) {
		return invalid('Type must be "macrosection" or "subsection" if provided');
	}

	if (data.type === BOARD_SECTION_TYPE.SUBSECTION) {
		if (!data.parent_id || typeof data.parent_id !== 'number' || !Number.isInteger(data.parent_id) || data.parent_id <= 0) {
			return invalid('parent_id is required for subsection ordering');
		}
	}

	const order_result = validateIdArray(data.order, 'order');
	if (!order_result.valid) {
		return order_result;
	}

	const order_arr = data.order as number[];
	if (order_arr.length === 0) {
		return invalid('order must not be empty');
	}

	const unique_ids = new Set(order_arr);
	if (unique_ids.size !== order_arr.length) {
		return invalid('order must not contain duplicate IDs');
	}

	return VALID;
};

/**
 * Validate an UpdatePinnedThreadOrderPayload.
 * Checks: section_id, order is a non-empty array of unique positive integers.
 */
export const validatePinnedThreadOrderPayload = (payload: unknown): ValidationResult => {
	if (!payload || typeof payload !== 'object') {
		return invalid('Payload is required');
	}

	const data = payload as Record<string, unknown>;

	if (!data.section_id || typeof data.section_id !== 'number' || !Number.isInteger(data.section_id) || data.section_id <= 0) {
		return invalid('section_id is required and must be a positive integer');
	}

	const order_result = validateIdArray(data.order, 'order');
	if (!order_result.valid) {
		return order_result;
	}

	const order_arr = data.order as number[];
	if (order_arr.length === 0) {
		return invalid('order must not be empty');
	}

	const unique_ids = new Set(order_arr);
	if (unique_ids.size !== order_arr.length) {
		return invalid('order must not contain duplicate IDs');
	}

	return VALID;
};

/**
 * Validate a ReportPayload.
 * Checks: message_id is a positive integer, reason is optional string.
 */
export const validateReportPayload = (payload: unknown): ValidationResult => {
	if (!payload || typeof payload !== 'object') {
		return invalid('Payload is required');
	}

	const data = payload as Record<string, unknown>;

	if (!data.message_id || typeof data.message_id !== 'number' || !Number.isInteger(data.message_id) || data.message_id <= 0) {
		return invalid('message_id is required and must be a positive integer');
	}

	if (data.reason !== undefined && data.reason !== null) {
		if (typeof data.reason !== 'string') {
			return invalid('reason must be a string');
		}
	}

	return VALID;
};

/**
 * Validate a ToggleNotificationsPayload.
 * Checks: enabled is a boolean.
 */
export const validateToggleNotificationsPayload = (payload: unknown): ValidationResult => {
	if (!payload || typeof payload !== 'object') {
		return invalid('Payload is required');
	}

	const data = payload as Record<string, unknown>;

	if (typeof data.enabled !== 'boolean') {
		return invalid('enabled is required and must be a boolean');
	}

	return VALID;
};

/**
 * Check that child_ids is a subset of parent_ids.
 * Used to validate allowed_characters for subsections against their parent macrosection.
 * If parent_ids is empty (= unrestricted), any child_ids are valid.
 */
export const validateAllowedCharactersSubset = (
	child_ids: number[],
	parent_ids: number[]
): ValidationResult => {
	if (parent_ids.length === 0) {
		return VALID;
	}

	const parent_set = new Set(parent_ids);
	const invalid_ids = child_ids.filter(id => !parent_set.has(id));

	if (invalid_ids.length > 0) {
		return {
			valid: false,
			error: `Character IDs [${invalid_ids.join(', ')}] are not allowed in the parent section`
		};
	}

	return VALID;
};

// ===== INTERNAL HELPERS =====

/**
 * Validate a title string for length and type.
 */
const validateTitle = (title: unknown, min_length: number, max_length: number): ValidationResult => {
	if (!title || typeof title !== 'string') {
		return invalid('Title is required');
	}

	const trimmed = title.trim();

	if (trimmed.length < min_length) {
		return invalid(`Title must be at least ${min_length} character(s)`);
	}

	if (trimmed.length > max_length) {
		return invalid(`Title must be at most ${max_length} characters`);
	}

	return VALID;
};

/**
 * Validate that a value is an array of positive integers.
 */
const validateIdArray = (value: unknown, field_name: string): ValidationResult => {
	if (!Array.isArray(value)) {
		return invalid(`${field_name} must be an array`);
	}

	for (const item of value) {
		if (typeof item !== 'number' || !Number.isInteger(item) || item <= 0) {
			return invalid(`${field_name} must contain only positive integers`);
		}
	}

	return VALID;
};
