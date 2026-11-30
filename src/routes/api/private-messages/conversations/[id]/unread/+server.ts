/**
 * API endpoint for marking conversation as unread
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrivateMessageRepository } from '$lib/database/repositories/private_message_repository';
import { privateMessagingSSEStore } from '$lib/server/private_messaging/sse_store';

/**
 * PUT: Mark conversation as unread
 */
export const PUT: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) {
		return error(401, 'Non autorizzato');
	}

	const conversation_id = parseInt(params.id);
	if (isNaN(conversation_id)) {
		return error(400, 'Invalid conversation ID');
	}

	try {
		const repo = new PrivateMessageRepository();

		// Check if participant
		const is_participant = await repo.isParticipant(conversation_id, locals.user.id);
		if (!is_participant) {
			return error(403, 'Non sei partecipante di questa conversazione');
		}

		await repo.markAsUnread(conversation_id, locals.user.id);

		// Broadcast unread count update to this character
		const unread_counts = await repo.getUnreadCountsByType(locals.user.id);
		await privateMessagingSSEStore.broadcastToCharacter(locals.user.id, 'unread_count_update', unread_counts);

		return json({
			success: true,
			message: 'Marcato come non letto'
		});
	} catch (err) {
		console.error('Error marking as unread:', err);
		return error(500, (err as Error).message || 'Errore interno');
	}
};
