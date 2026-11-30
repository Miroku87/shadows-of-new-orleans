import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getBoardSectionRepository,
	getBoardReadStatusRepository
} from '$lib/database/repository_factory';
import { canViewSection } from '$lib/server/board/permissions';
import { BOARD_SECTION_TYPE } from '$lib/types/board';

/**
 * POST /api/board/sections/[id]/unread -- Mark all messages in a section as unread
 */
export const POST: RequestHandler = async ({ params, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const section_id = parseInt(params.id);
		if (isNaN(section_id) || section_id <= 0) {
			return error(400, 'ID sezione non valido');
		}

		const character_id = locals.user.id;
		const section_repo = getBoardSectionRepository();

		const section = await section_repo.findById(section_id);
		if (!section) {
			return error(404, 'Sezione non trovata');
		}

		const section_allowed = await section_repo.getAllowedCharacters(section_id);
		let macro_allowed: number[] = [];
		if (section.type === BOARD_SECTION_TYPE.SUBSECTION && section.parent_id) {
			macro_allowed = await section_repo.getAllowedCharacters(section.parent_id);
		}

		if (!canViewSection(locals.user, section_allowed, character_id) || !canViewSection(locals.user, macro_allowed, character_id)) {
			return error(403, 'Non autorizzato a visualizzare questa sezione');
		}

		const read_status_repo = getBoardReadStatusRepository();
		await read_status_repo.markSectionUnread(character_id, section_id);

		return json({ success: true });
	} catch (err) {
		console.error('Error marking board section as unread:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
