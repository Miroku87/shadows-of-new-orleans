// Board permission functions -- pure functions for authorization checks.
// These functions operate on plain data (no database access).

import { ROLE_ADMIN, ROLE_MASTER } from '$lib/types/character';

/** Minimal user info needed for permission checks */
export interface BoardUser {
	role: 'admin' | 'master' | 'player';
	is_master: boolean;
	is_admin: boolean;
}

/** Context for thread/reply edit/delete permission checks */
export interface ContentPermissionContext {
	author_character_id: number | null;
	created_at: Date;
}

/**
 * Check if user can create sections (macro or sub). Admin only.
 */
export const canCreateSection = (user: BoardUser): boolean => {
	return user.role === ROLE_ADMIN;
};

/**
 * Check if user can delete a section (macro or sub). Admin only.
 */
export const canDeleteSection = (user: BoardUser): boolean => {
	return user.role === ROLE_ADMIN;
};

/**
 * Check if user can edit a section (title, allowed_characters). Admin only.
 */
export const canEditSection = (
	user: BoardUser,
	section_moderator_ids: number[],
	parent_moderator_ids: number[],
	character_id: number
): boolean => {
	return user.role === ROLE_ADMIN;
};

/**
 * Check if user can manage moderators (add/remove). Admin only.
 */
export const canManageModerators = (user: BoardUser): boolean => {
	return user.role === ROLE_ADMIN;
};

/**
 * Check if user can edit a thread (title, first message).
 * Master/admin/moderator always can.
 * Author can only within time limit.
 */
export const canEditThread = (
	user: BoardUser,
	context: ContentPermissionContext,
	character_id: number,
	effective_moderator_ids: number[],
	edit_time_limit_seconds: number
): boolean => {
	if (user.role === ROLE_MASTER || user.role === ROLE_ADMIN) {
		return true;
	}

	if (effective_moderator_ids.includes(character_id)) {
		return true;
	}

	if (context.author_character_id === character_id) {
		return isWithinEditTimeLimit(context.created_at, edit_time_limit_seconds);
	}

	return false;
};

/**
 * Check if user can delete a thread.
 * Same logic as canEditThread.
 */
export const canDeleteThread = (
	user: BoardUser,
	context: ContentPermissionContext,
	character_id: number,
	effective_moderator_ids: number[],
	edit_time_limit_seconds: number
): boolean => {
	return canEditThread(user, context, character_id, effective_moderator_ids, edit_time_limit_seconds);
};

/**
 * Check if user can edit a reply.
 * Same logic as canEditThread.
 */
export const canEditReply = (
	user: BoardUser,
	context: ContentPermissionContext,
	character_id: number,
	effective_moderator_ids: number[],
	edit_time_limit_seconds: number
): boolean => {
	return canEditThread(user, context, character_id, effective_moderator_ids, edit_time_limit_seconds);
};

/**
 * Check if user can delete a reply.
 * Same logic as canEditThread.
 */
export const canDeleteReply = (
	user: BoardUser,
	context: ContentPermissionContext,
	character_id: number,
	effective_moderator_ids: number[],
	edit_time_limit_seconds: number
): boolean => {
	return canEditThread(user, context, character_id, effective_moderator_ids, edit_time_limit_seconds);
};

/**
 * Check if user can pin/unpin threads or set allowed_characters on a thread.
 * Master/admin/moderator only.
 */
export const canPinThread = (
	user: BoardUser,
	character_id: number,
	effective_moderator_ids: number[]
): boolean => {
	if (user.role === ROLE_MASTER || user.role === ROLE_ADMIN) {
		return true;
	}

	return effective_moderator_ids.includes(character_id);
};

/**
 * Check if user can set allowed_characters on a thread.
 * Same as canPinThread.
 */
export const canSetAllowedCharacters = (
	user: BoardUser,
	character_id: number,
	effective_moderator_ids: number[]
): boolean => {
	return canPinThread(user, character_id, effective_moderator_ids);
};

/**
 * Check if a character can view a section.
 * Master/admin always can. If allowed_characters is empty, everyone can.
 * Otherwise, character must be in the list.
 */
export const canViewSection = (
	user: BoardUser,
	allowed_characters: number[],
	character_id: number
): boolean => {
	if (user.role === ROLE_MASTER || user.role === ROLE_ADMIN) {
		return true;
	}

	if (allowed_characters.length === 0) {
		return true;
	}

	return allowed_characters.includes(character_id);
};

/**
 * Check if a character can view a thread (hierarchical check).
 * Must pass visibility at all levels: macro section, subsection, thread.
 * Master/admin always can.
 */
export const canViewThread = (
	user: BoardUser,
	thread_allowed: number[],
	section_allowed: number[],
	macro_allowed: number[],
	character_id: number
): boolean => {
	if (user.role === ROLE_MASTER || user.role === ROLE_ADMIN) {
		return true;
	}

	// Check macro section visibility
	if (macro_allowed.length > 0 && !macro_allowed.includes(character_id)) {
		return false;
	}

	// Check subsection visibility
	if (section_allowed.length > 0 && !section_allowed.includes(character_id)) {
		return false;
	}

	// Check thread visibility
	if (thread_allowed.length > 0 && !thread_allowed.includes(character_id)) {
		return false;
	}

	return true;
};

/**
 * Check if a timestamp is within the edit time limit.
 */
export const isWithinEditTimeLimit = (created_at: Date, limit_seconds: number): boolean => {
	const now = Date.now();
	const created_ms = created_at.getTime();
	const limit_ms = limit_seconds * 1000;

	return (now - created_ms) < limit_ms;
};

/**
 * Check if a character is an effective moderator (direct or inherited from parent).
 */
export const isEffectiveModerator = (
	character_id: number,
	section_moderator_ids: number[],
	parent_moderator_ids: number[]
): boolean => {
	return section_moderator_ids.includes(character_id) || parent_moderator_ids.includes(character_id);
};

/**
 * Return the reason why an edit/delete operation is denied, or null if allowed.
 * Provides clear user-facing messages (e.g. time limit expired).
 */
export const getEditDenialReason = (
	user: BoardUser,
	context: ContentPermissionContext,
	character_id: number,
	effective_moderator_ids: number[],
	edit_time_limit_seconds: number
): string | null => {
	if (user.role === ROLE_MASTER || user.role === ROLE_ADMIN) {
		return null;
	}

	if (effective_moderator_ids.includes(character_id)) {
		return null;
	}

	if (context.author_character_id === character_id) {
		if (isWithinEditTimeLimit(context.created_at, edit_time_limit_seconds)) {
			return null;
		}
		return `Il tempo limite per la modifica è scaduto (${Math.floor(edit_time_limit_seconds / 60)} minuti)`;
	}

	return 'Non autorizzato a modificare questo contenuto';
};
