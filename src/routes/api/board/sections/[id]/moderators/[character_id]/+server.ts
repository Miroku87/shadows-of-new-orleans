import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getBoardSectionRepository } from '$lib/database/repository_factory';
import { canManageModerators } from '$lib/server/board/permissions';

/**
 * DELETE /api/board/sections/[id]/moderators/[character_id] -- Remove a moderator (master/admin only)
 */
export const DELETE: RequestHandler = async ({ params, locals }) => {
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

		const character_id = parseInt(params.character_id);
		if (isNaN(character_id) || character_id <= 0) {
			return error(400, 'ID personaggio non valido');
		}

		const section_repo = getBoardSectionRepository();

		const section = await section_repo.findById(section_id);
		if (!section) {
			return error(404, 'Sezione non trovata');
		}

		// Check if the character is actually a direct moderator of this section
		const current_moderators = await section_repo.getModerators(section_id);
		if (!current_moderators.includes(character_id)) {
			return error(404, 'Il personaggio non e\' moderatore di questa sezione');
		}

		await section_repo.removeModerator(section_id, character_id);

		const moderators = await section_repo.getEffectiveModeratorCharacters(section_id);

		return json(moderators);
	} catch (err) {
		console.error('Error removing board section moderator:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
