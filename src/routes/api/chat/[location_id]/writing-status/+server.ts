// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { sseStore } from '$lib/server/chat/sse_store';
import { getCharacterPresenceRepository } from '$lib/database/repository_factory';
import { SSE_EVENT } from '$lib/types/sse';

/**
 * POST /api/chat/[location_id]/writing-status
 * Updates character writing status and broadcasts to MASTERs only
 */
export const POST: RequestHandler = async ({ params, request }) => {
	const location_id = parseInt(params.location_id);

	if (isNaN(location_id)) {
		throw error(400, 'Invalid location_id');
	}

	const body = await request.json();
	const { character_id, is_writing } = body;

	if (typeof character_id !== 'number') {
		throw error(400, 'Missing or invalid character_id');
	}

	if (typeof is_writing !== 'boolean') {
		throw error(400, 'Missing or invalid is_writing');
	}

	const presence_repository = getCharacterPresenceRepository();

	// Check that character is an active participant (persistent participation flag)
	const presence = await presence_repository.findByCharacterAndLocation(character_id, location_id);
	if (!presence || !presence.is_active_participant) {
		throw error(403, 'Non puoi aggiornare stato scrittura come spettatore');
	}

	// Update last activity for the character
	try {
		await presence_repository.updateLastActivity(location_id, character_id);
	} catch (err) {
		console.error('Error updating character last activity:', err);
	}

	// Get all presences in location to find MASTERs
	const presences = await presence_repository.findByLocation(location_id);

	// Filter for MASTER and ADMIN characters
	const master_character_ids = presences
		.filter((p) => p.character.is_master)
		.map((p) => p.character_id);

	// Broadcast writing status to MASTERs only
	if (master_character_ids.length > 0) {
		await sseStore.broadcastToCharacters(
			location_id,
			master_character_ids,
			SSE_EVENT.CHARACTER_WRITING,
			{
				character_id,
				is_writing
			}
		);
	}

	return json({ success: true });
};
