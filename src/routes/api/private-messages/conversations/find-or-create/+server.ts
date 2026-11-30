/**
 * API endpoint for finding or creating 1:1 conversations
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrivateMessageRepository } from '$lib/database/repositories/private_message_repository';
import type { PrivateMessageType } from '$lib/types/private_messages';
import { STATUS_APPROVED } from '$lib/types/character';

/**
 * POST: Find existing 1:1 conversation or create new one (without messages)
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user) {
		return error(401, 'Non autorizzato');
	}

	try {
		const body = await request.json();
		const { other_character_id, type } = body;

		if (!other_character_id || typeof other_character_id !== 'number') {
			return error(400, 'other_character_id is required');
		}

		if (!type || (type !== 'in_game' && type !== 'off_game')) {
			return error(400, 'Invalid type');
		}

		// Block non-approved characters from in_game conversations
		if (type === 'in_game') {
			const repo_check = new PrivateMessageRepository();
			const character_status = await repo_check.getCharacterStatus(locals.user.id);
			if (character_status !== STATUS_APPROVED) {
				return error(403, 'Solo personaggi approvati possono accedere alle conversazioni In Gioco');
			}
		}

		if (other_character_id === locals.user.id) {
			return error(400, 'Non puoi avviare una conversazione con te stesso');
		}

		const repo = new PrivateMessageRepository();

		// Find or create 1:1 conversation
		const conversation_id = await repo.findOrCreate1to1Conversation(
			locals.user.id,
			other_character_id,
			type as PrivateMessageType
		);

		return json({
			success: true,
			conversation_id
		});
	} catch (err) {
		console.error('Error finding/creating conversation:', err);
		return error(500, (err as Error).message || 'Errore interno');
	}
};
