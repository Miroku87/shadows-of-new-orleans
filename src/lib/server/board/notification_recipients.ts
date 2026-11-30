// Board notification recipient filtering -- decides which connected characters
// may receive an SSE notification for a thread, honoring visibility rules.

import { canViewThread, type BoardUser } from '$lib/server/board/permissions';
import { ROLE_MASTER, ROLE_ADMIN } from '$lib/types/character';
import { getBoardSectionRepository } from '$lib/database/repository_factory';
import { boardSSEStore } from '$lib/server/board/sse_store';

/** Visibility data needed to evaluate whether a character can see a thread */
export interface ThreadVisibility {
	thread_allowed: number[];
	section_allowed: number[];
	macro_allowed: number[];
}

/**
 * Build a minimal BoardUser from a character role for visibility checks.
 * Visibility functions only read `role`, so is_master/is_admin are derived from it.
 */
const buildBoardUserFromRole = (role: 'admin' | 'player' | 'master'): BoardUser => {
	return {
		role,
		is_master: role === ROLE_MASTER,
		is_admin: role === ROLE_ADMIN
	};
};

/**
 * Return the IDs of connected characters (excluding the author) who are allowed
 * to see the given thread and should therefore receive a notification.
 */
export const getVisibleRecipientIds = async (
	author_character_id: number,
	visibility: ThreadVisibility
): Promise<number[]> => {
	const candidate_ids = new Set<number>();
	for (const connection of boardSSEStore.getAllConnections().values()) {
		if (connection.character_id !== author_character_id && !connection.is_closed) {
			candidate_ids.add(connection.character_id);
		}
	}

	if (candidate_ids.size === 0) {
		return [];
	}

	// Fetch roles in bulk to evaluate visibility per candidate
	const section_repo = getBoardSectionRepository();
	const candidate_infos = await section_repo.getBoardCharacterInfoByIds([...candidate_ids]);

	const recipient_ids: number[] = [];
	for (const info of candidate_infos) {
		const user = buildBoardUserFromRole(info.role);
		const can_view = canViewThread(
			user,
			visibility.thread_allowed,
			visibility.section_allowed,
			visibility.macro_allowed,
			info.id
		);

		if (can_view) {
			recipient_ids.push(info.id);
		}
	}

	return recipient_ids;
};
