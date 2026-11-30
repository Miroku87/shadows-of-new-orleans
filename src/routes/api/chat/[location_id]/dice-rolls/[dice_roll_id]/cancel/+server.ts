// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getDiceRollRepository,
	getChatMessageRepository
} from '$lib/database/repository_factory';
import { sseStore } from '$lib/server/chat/sse_store';
import { SSE_EVENT } from '$lib/types/sse';

/**
 * PATCH /api/chat/[location_id]/dice-rolls/[dice_roll_id]/cancel
 * Cancel a dice roll (only master/admin)
 */
export const PATCH: RequestHandler = async ({ params, locals }) => {
	if (!locals.user || !locals.session) {
		error(401, 'Non autenticato');
	}

	const location_id = parseInt(params.location_id);
	const dice_roll_id = parseInt(params.dice_roll_id);

	if (isNaN(location_id) || isNaN(dice_roll_id)) {
		error(400, 'ID non validi');
	}

	// Check if user is master/admin
	if (!locals.user.is_master) {
		error(403, 'Solo i master e gli admin possono annullare tiri di dado');
	}

	try {
		const dice_roll_repository = getDiceRollRepository();
		const chat_message_repository = getChatMessageRepository();

		// Verify dice roll exists
		const dice_roll = await dice_roll_repository.findById(dice_roll_id);

		if (!dice_roll) {
			error(404, 'Tiro di dado non trovato');
		}

		// Verify the message belongs to this location
		const message = await chat_message_repository.findById(dice_roll.chat_message_id);

		if (!message) {
			error(404, 'Messaggio associato non trovato');
		}

		if (message.location_id !== location_id) {
			error(400, 'Il tiro di dado non appartiene a questa location');
		}

		// Cancel the dice roll
		await dice_roll_repository.cancel(dice_roll_id);

		// Broadcast SSE event to connected clients
		await sseStore.broadcast(location_id, SSE_EVENT.DICE_ROLL_CANCELED, {
			dice_roll_id
		});

		return json({
			success: true
		});
	} catch (err) {
		console.error('Error canceling dice roll:', err);
		error(500, 'Errore durante l\'annullamento del tiro di dado');
	}
};
