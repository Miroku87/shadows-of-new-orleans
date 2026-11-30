import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getBoardSectionRepository,
	getBoardThreadRepository,
	getBoardReadStatusRepository
} from '$lib/database/repository_factory';
import { canViewSection, canViewThread } from '$lib/server/board/permissions';
import { BOARD_SECTION_TYPE, BOARD_THREAD_STATUS } from '$lib/types/board';

/**
 * POST /api/board/threads/[id]/unread -- Mark thread as unread (removes all read status)
 */
export const POST: RequestHandler = async ({ params, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const thread_id = parseInt(params.id);
		if (isNaN(thread_id) || thread_id <= 0) {
			return error(400, 'ID thread non valido');
		}

		const character_id = locals.user.id;
		const thread_repo = getBoardThreadRepository();
		const section_repo = getBoardSectionRepository();

		// Verify thread exists
		const thread = await thread_repo.findById(thread_id);
		if (!thread || thread.status === BOARD_THREAD_STATUS.DELETED) {
			return error(404, 'Thread non trovato');
		}

		// Check visibility hierarchy
		const section = await section_repo.findById(thread.section_id);
		if (!section) {
			return error(404, 'Sezione non trovata');
		}

		const section_allowed = await section_repo.getAllowedCharacters(thread.section_id);
		const thread_allowed = await thread_repo.getAllowedCharacters(thread_id);

		let macro_allowed: number[] = [];
		if (section.type === BOARD_SECTION_TYPE.SUBSECTION && section.parent_id) {
			macro_allowed = await section_repo.getAllowedCharacters(section.parent_id);
		}

		if (!canViewThread(locals.user, thread_allowed, section_allowed, macro_allowed, character_id)) {
			return error(403, 'Non autorizzato a visualizzare questo thread');
		}

		const read_status_repo = getBoardReadStatusRepository();
		await read_status_repo.markThreadUnread(character_id, thread_id);

		return json({ success: true });
	} catch (err) {
		console.error('Error marking board thread as unread:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
