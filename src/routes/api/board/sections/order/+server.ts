import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getBoardSectionRepository } from '$lib/database/repository_factory';
import { canCreateSection } from '$lib/server/board/permissions';
import { validateUpdateOrderPayload } from '$lib/server/board/validators';
import type { UpdateOrderPayload } from '$lib/types/board';

/**
 * PUT /api/board/sections/order -- Reorder sections (master/admin only)
 */
export const PUT: RequestHandler = async ({ request, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		// Reordering requires same permission as creating sections
		if (!canCreateSection(locals.user)) {
			return error(403, 'Non autorizzato a riordinare le sezioni');
		}

		const body = await request.json();
		const validation = validateUpdateOrderPayload(body);
		if (!validation.valid) {
			return error(400, validation.error!);
		}

		const payload = body as UpdateOrderPayload;
		const section_repo = getBoardSectionRepository();

		await section_repo.updateOrder(payload.order);

		return json({ success: true });
	} catch (err) {
		console.error('Error reordering board sections:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
