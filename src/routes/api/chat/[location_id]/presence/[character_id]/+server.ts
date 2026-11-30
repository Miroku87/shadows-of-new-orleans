// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getCharacterPresenceRepository } from '$lib/database/repository_factory';
import { sseStore } from '$lib/server/chat/sse_store';
import { presenceStore } from '$lib/server/chat/presence_store';
import { SSE_EVENT } from '$lib/types/sse';
import { ACTIVITY_STATUS_OFFLINE } from '$config';

/**
 * DELETE /api/chat/[location_id]/presence/[character_id]
 * Explicit logout from a chat room (removes presence immediately)
 */
export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.user || !locals.session) {
		error(401, 'Non autenticato');
	}

	const location_id = parseInt(params.location_id);
	const character_id = parseInt(params.character_id);

	if (isNaN(location_id)) {
		error(400, 'Location ID non valido');
	}

	if (isNaN(character_id)) {
		error(400, 'Character ID non valido');
	}

	// Verify that logged-in character matches character_id OR is MASTER/ADMIN
	if (locals.user.id !== character_id && !locals.user.is_master) {
		error(403, 'Non autorizzato a rimuovere questa presenza');
	}

	try {
		const presence_repository = getCharacterPresenceRepository();

		// Check if presence exists
		const presence = await presence_repository.findByCharacterAndLocation(
			character_id,
			location_id
		);

		if (!presence) {
			error(404, 'Presenza non trovata');
		}

		// 1. Remove from DB (immediate removal)
		await presence_repository.remove(location_id, character_id);

		// 2. Remove from in-memory presence store
		presenceStore.remove(character_id, location_id);

		// 3. Close SSE connection if active
		sseStore.removeByCharacterAndLocation(character_id, location_id);

		// 4. Broadcast character_activity_changed event
		await sseStore.broadcast(location_id, SSE_EVENT.CHARACTER_ACTIVITY_CHANGED, {
			character_id,
			activity_status: ACTIVITY_STATUS_OFFLINE,
			has_connection: false
		});

		return json({
			success: true,
			message: 'Presenza rimossa con successo'
		});
	} catch (err: unknown) {
		console.error('Error removing presence:', err);
		error(500, 'Errore durante la rimozione della presenza');
	}
};
