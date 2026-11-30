/**
 * API endpoint to find existing 1:1 conversation
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrivateMessageRepository } from '$lib/database/repositories/private_message_repository';
import type { PrivateMessageType } from '$lib/types/private_messages';

/**
 * GET /api/private-messages/conversations/find
 * Find existing 1:1 conversation between current user and another character
 */
export const GET: RequestHandler = async ({ locals, url }) => {
	// Auth check
	if (!locals.user || !locals.session) {
		return error(401, 'Non autorizzato');
	}

	const other_character_id_param = url.searchParams.get('other_character_id');
	const type = url.searchParams.get('type') as PrivateMessageType;

	if (!other_character_id_param || !type) {
		return error(400, 'Missing parameters: other_character_id and type are required');
	}

	const other_character_id = parseInt(other_character_id_param, 10);
	if (isNaN(other_character_id)) {
		return error(400, 'Invalid other_character_id');
	}

	if (type !== 'in_game' && type !== 'off_game') {
		return error(400, 'Invalid type: must be in_game or off_game');
	}

	const repository = new PrivateMessageRepository();

	// Find conversation with exactly these 2 participants
	const conversation_id = await repository.findConversationByParticipants(
		[locals.user.id, other_character_id],
		type
	);

	if (!conversation_id) {
		return json(null);
	}

	// Fetch full conversation details
	const conversation = await repository.getConversationById(conversation_id, locals.user.id);

	return json(conversation);
};
