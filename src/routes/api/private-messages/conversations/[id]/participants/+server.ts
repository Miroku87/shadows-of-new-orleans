/**
 * API endpoint for adding participants to group conversations
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrivateMessageRepository } from '$lib/database/repositories/private_message_repository';
import { privateMessagingSSEStore } from '$lib/server/private_messaging/sse_store';

/**
 * POST: Add participants to conversation
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	// Auth check
	if (!locals.user || !locals.session) {
		return error(401, 'Non autorizzato');
	}

	const conversation_id = parseInt(params.id);
	if (isNaN(conversation_id)) {
		return error(400, 'Invalid conversation ID');
	}

	try {
		const body = await request.json();

		// Validate participant_ids
		if (!Array.isArray(body.participant_ids) || body.participant_ids.length === 0) {
			return error(400, 'At least one participant required');
		}

		if (!body.participant_ids.every((id: unknown) => typeof id === 'number' && id > 0)) {
			return error(400, 'Invalid participant IDs');
		}

		const repo = new PrivateMessageRepository();

		// Verify user is participant
		const is_participant = await repo.isParticipant(conversation_id, locals.user.id);
		if (!is_participant) {
			return error(403, 'Not a participant in this conversation');
		}

		// Add participants (validates creator permission)
		await repo.addParticipants(conversation_id, body.participant_ids, locals.user.id);

		// Get updated conversation
		const updated_conversation = await repo.getConversationById(conversation_id, locals.user.id);
		if (!updated_conversation) {
			return error(404, 'Conversation not found after update');
		}

		// Get all participant IDs for SSE broadcast
		const all_participant_ids = await repo.getParticipantIds(conversation_id);

		// Get last message (system message)
		const last_message = updated_conversation.messages[updated_conversation.messages.length - 1];

		// Broadcast to all participants (including new ones)
		for (const participant_id of all_participant_ids) {
			const unread_counts = await repo.getUnreadCountsByType(participant_id);

			await privateMessagingSSEStore.broadcastToCharacter(participant_id, 'new_message', {
				conversation_id,
				message: last_message,
				unread_counts
			});
		}

		return json({
			success: true,
			data: updated_conversation
		});
	} catch (err) {
		console.error('Error adding participants:', err);
		const error_msg = (err as Error).message;

		if (
			error_msg.includes('not found') ||
			error_msg.includes('required') ||
			error_msg.includes('Cannot add') ||
			error_msg.includes('Only conversation creator') ||
			error_msg.includes('already in conversation')
		) {
			return error(400, error_msg);
		}

		return error(500, error_msg || 'Errore interno');
	}
};
