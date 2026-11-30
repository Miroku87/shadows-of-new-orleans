/**
 * API endpoint for getting single conversation and deleting participation
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrivateMessageRepository } from '$lib/database/repositories/private_message_repository';

/**
 * GET: Get single conversation with all messages
 */
export const GET: RequestHandler = async ({ params, url, locals }) => {
	if (!locals.user) {
		return error(401, 'Non autorizzato');
	}

	const conversation_id = parseInt(params.id);
	if (isNaN(conversation_id)) {
		return error(400, 'Invalid conversation ID');
	}

	const limit = parseInt(url.searchParams.get('limit') ?? '50');
	if (isNaN(limit) || limit < 1 || limit > 500) {
		return error(400, 'Invalid limit');
	}

	try {
		const repo = new PrivateMessageRepository();
		const conversation = await repo.getConversationById(conversation_id, locals.user.id, { limit });

		if (!conversation) {
			return error(404, 'Conversazione non trovata');
		}

		// Mark as read when viewing
		await repo.markAsRead(conversation_id, locals.user.id);

		return json({
			success: true,
			data: conversation
		});
	} catch (err) {
		console.error('Error fetching conversation:', err);
		return error(500, (err as Error).message || 'Errore interno');
	}
};

/**
 * PATCH: Update conversation properties (e.g. rename group)
 */
export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		return error(401, 'Non autorizzato');
	}

	const conversation_id = parseInt(params.id);
	if (isNaN(conversation_id)) {
		return error(400, 'Invalid conversation ID');
	}

	try {
		const body = await request.json();
		const { group_name } = body;

		if (typeof group_name !== 'string') {
			return error(400, 'group_name is required');
		}

		const repo = new PrivateMessageRepository();
		await repo.updateGroupName(conversation_id, group_name.trim(), locals.user.id);

		return json({
			success: true,
			data: { group_name: group_name.trim() }
		});
	} catch (err) {
		const message = (err as Error).message || 'Errore interno';

		if (message === 'Only conversation creator can rename') {
			return error(403, message);
		}
		if (message === 'Conversation not found') {
			return error(404, message);
		}
		if (message === 'Cannot rename a 1:1 conversation' || message === 'Group name length invalid') {
			return error(400, message);
		}

		console.error('Error updating conversation:', err);
		return error(500, message);
	}
};

/**
 * DELETE: Remove character from conversation
 */
export const DELETE: RequestHandler = async ({ params, locals }) => {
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

		// Remove participant (soft-delete)
		await repo.removeParticipant(conversation_id, locals.user.id);

		return json({
			success: true,
			message: 'Conversazione rimossa'
		});
	} catch (err) {
		console.error('Error leaving conversation:', err);
		return error(500, (err as Error).message || 'Errore interno');
	}
};
