// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getChatMessageRepository } from '$lib/database/repository_factory';
import { sseStore } from '$lib/server/chat/sse_store';
import { SSE_EVENT } from '$lib/types/sse';

/**
 * DELETE /api/chat/[location_id]/messages/[message_id]
 * Soft-delete a message (only master/admin)
 */
export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.user || !locals.session) {
		error(401, 'Non autenticato');
	}

	const location_id = parseInt(params.location_id);
	const message_id = parseInt(params.message_id);

	if (isNaN(location_id) || isNaN(message_id)) {
		error(400, 'ID non validi');
	}

	// Check if user is master/admin
	if (!locals.user.is_master) {
		error(403, 'Solo i master e gli admin possono eliminare messaggi');
	}

	try {
		const chat_message_repository = getChatMessageRepository();

		// Verify message exists and belongs to this location
		const message = await chat_message_repository.findById(message_id);

		if (!message) {
			error(404, 'Messaggio non trovato');
		}

		if (message.location_id !== location_id) {
			error(400, 'Il messaggio non appartiene a questa location');
		}

		// Soft delete the message
		await chat_message_repository.softDelete(message_id);

		// Broadcast SSE event to connected clients
		await sseStore.broadcast(location_id, SSE_EVENT.MESSAGE_DELETED, {
			message_id
		});

		return json({
			success: true
		});
	} catch (err) {
		console.error('Error deleting message:', err);
		error(500, 'Errore durante l\'eliminazione del messaggio');
	}
};
