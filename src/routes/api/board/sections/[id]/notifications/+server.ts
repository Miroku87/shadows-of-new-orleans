import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getBoardSectionRepository,
	getBoardPreferenceRepository
} from '$lib/database/repository_factory';
import { canViewSection } from '$lib/server/board/permissions';
import { validateToggleNotificationsPayload } from '$lib/server/board/validators';
import { BOARD_SECTION_TYPE, type ToggleNotificationsPayload } from '$lib/types/board';

/**
 * POST /api/board/sections/[id]/notifications -- Toggle section notifications with cascade
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const section_id = parseInt(params.id);
		if (isNaN(section_id) || section_id <= 0) {
			return error(400, 'ID sezione non valido');
		}

		const body = await request.json();
		const validation = validateToggleNotificationsPayload(body);
		if (!validation.valid) {
			return error(400, validation.error!);
		}

		const payload = body as ToggleNotificationsPayload;
		const character_id = locals.user.id;
		const section_repo = getBoardSectionRepository();

		// Verify section exists
		const section = await section_repo.findById(section_id);
		if (!section) {
			return error(404, 'Sezione non trovata');
		}

		// Verify visibility
		const allowed_characters = await section_repo.getAllowedCharacters(section_id);
		if (!canViewSection(locals.user, allowed_characters, character_id)) {
			return error(403, 'Non autorizzato a visualizzare questa sezione');
		}

		const pref_repo = getBoardPreferenceRepository();

		// Set the preference
		await pref_repo.setSectionPreference(character_id, section_id, payload.enabled);

		// Cascade disable: when disabling a macrosection, disable its subsections and threads
		if (!payload.enabled && section.type === BOARD_SECTION_TYPE.MACROSECTION) {
			await pref_repo.cascadeDisableMacrosection(character_id, section_id);
		}

		// Cascade disable: when disabling a subsection, disable its threads
		if (!payload.enabled && section.type === BOARD_SECTION_TYPE.SUBSECTION) {
			await pref_repo.cascadeDisableSubsection(character_id, section_id);
		}

		return json({ success: true, enabled: payload.enabled });
	} catch (err) {
		console.error('Error toggling board section notifications:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
