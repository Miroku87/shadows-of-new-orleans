import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { CharacterRepository } from '$lib/database';

/**
 * Receives heartbeat pings from the client to track online/idle status
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user || !locals.session) {
		return error(401, 'Non autorizzato');
	}

	try {
		const body = await request.json();
		const is_active = body.is_active === true;

		const character_repo = new CharacterRepository();
		await character_repo.updateHeartbeat(locals.user.id, is_active);

		return json({ success: true });
	} catch (err) {
		console.error('[Heartbeat] Error:', err);
		return error(500, 'Errore interno del server');
	}
};
