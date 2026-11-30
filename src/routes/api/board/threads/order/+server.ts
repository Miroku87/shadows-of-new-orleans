import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getBoardSectionRepository,
	getBoardThreadRepository
} from '$lib/database/repository_factory';
import { canPinThread } from '$lib/server/board/permissions';
import { validatePinnedThreadOrderPayload } from '$lib/server/board/validators';
import type { UpdatePinnedThreadOrderPayload } from '$lib/types/board';

/**
 * PUT /api/board/threads/order -- Reorder pinned threads in a section
 */
export const PUT: RequestHandler = async ({ request, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const body = await request.json();
		const validation = validatePinnedThreadOrderPayload(body);
		if (!validation.valid) {
			return error(400, validation.error!);
		}

		const payload = body as UpdatePinnedThreadOrderPayload;
		const character_id = locals.user.id;
		const section_repo = getBoardSectionRepository();

		// Verify section exists
		const section = await section_repo.findById(payload.section_id);
		if (!section) {
			return error(404, 'Sezione non trovata');
		}

		// Check permission
		const effective_moderator_ids = await section_repo.getEffectiveModerators(payload.section_id);
		if (!canPinThread(locals.user, character_id, effective_moderator_ids)) {
			return error(403, 'Non autorizzato a riordinare i thread fissati');
		}

		const thread_repo = getBoardThreadRepository();
		await thread_repo.updatePinnedOrder(payload.section_id, payload.order);

		return json({ success: true });
	} catch (err) {
		console.error('Error reordering pinned threads:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
