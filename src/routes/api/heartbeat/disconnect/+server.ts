import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { CharacterRepository } from '$lib/database';

/**
 * Receives beacon signal on page unload to immediately mark character offline
 */
export const POST: RequestHandler = async ({ locals }) => {
	if (!locals.user || !locals.session) {
		return error(401, 'Non autorizzato');
	}

	try {
		const character_repo = new CharacterRepository();
		await character_repo.clearHeartbeat(locals.user.id);

		return json({ success: true });
	} catch (err) {
		console.error('[Heartbeat] Disconnect error:', err);
		return error(500, 'Errore interno del server');
	}
};
