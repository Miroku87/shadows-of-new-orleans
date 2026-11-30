import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getBoardSectionRepository } from '$lib/database/repository_factory';
import { canManageModerators } from '$lib/server/board/permissions';

/**
 * GET /api/board/sections/[id]/moderators -- List effective moderators for a section
 */
export const GET: RequestHandler = async ({ params, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const section_id = parseInt(params.id);
		if (isNaN(section_id) || section_id <= 0) {
			return error(400, 'ID sezione non valido');
		}

		const section_repo = getBoardSectionRepository();

		const section = await section_repo.findById(section_id);
		if (!section) {
			return error(404, 'Sezione non trovata');
		}

		const moderators = await section_repo.getEffectiveModeratorCharacters(section_id);

		return json(moderators);
	} catch (err) {
		console.error('Error listing board section moderators:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};

/**
 * POST /api/board/sections/[id]/moderators -- Add a moderator to a section (master/admin only)
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		if (!canManageModerators(locals.user)) {
			return error(403, 'Solo master e admin possono gestire i moderatori');
		}

		const section_id = parseInt(params.id);
		if (isNaN(section_id) || section_id <= 0) {
			return error(400, 'ID sezione non valido');
		}

		const body = await request.json();
		const character_id = body.character_id;

		if (!character_id || typeof character_id !== 'number' || !Number.isInteger(character_id) || character_id <= 0) {
			return error(400, 'character_id deve essere un intero positivo');
		}

		const section_repo = getBoardSectionRepository();

		const section = await section_repo.findById(section_id);
		if (!section) {
			return error(404, 'Sezione non trovata');
		}

		// Check if already a moderator
		const current_moderators = await section_repo.getModerators(section_id);
		if (current_moderators.includes(character_id)) {
			return error(409, 'Il personaggio e\' gia\' moderatore di questa sezione');
		}

		await section_repo.addModerator(section_id, character_id);

		const moderators = await section_repo.getEffectiveModeratorCharacters(section_id);

		return json(moderators, { status: 201 });
	} catch (err) {
		console.error('Error adding board section moderator:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
