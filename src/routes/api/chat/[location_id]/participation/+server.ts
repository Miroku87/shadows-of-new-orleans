// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getCharacterPresenceRepository, getCharacterRepository } from '$lib/database/repository_factory';
import { sseStore } from '$lib/server/chat/sse_store';
import { presenceStore } from '$lib/server/chat/presence_store';
import { SSE_EVENT } from '$lib/types/sse';

/**
 * PATCH /api/chat/[location_id]/participation
 * Toggle a character from spectator to active participant
 * Only for master/admin characters
 */
export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	const location_id = parseInt(params.location_id);
	if (isNaN(location_id)) {
		throw error(400, 'Invalid location_id');
	}

	const user = locals.user;
	if (!user) {
		throw error(401, 'Unauthorized');
	}

	const body = await request.json();
	const character_id = body.character_id;

	if (!character_id || typeof character_id !== 'number') {
		throw error(400, 'Missing or invalid character_id');
	}

	// Verify that logged-in character matches character_id OR is ADMIN
	// (Masters/Admins can toggle their own participation)
	if (character_id !== user.id && !user.is_admin) {
		throw error(403, 'You do not own this character');
	}

	// Get character to check if master/admin
	const character_repository = getCharacterRepository();
	const character = await character_repository.getPrivateCharacterById(character_id);

	if (!character) {
		throw error(404, 'Character not found');
	}

	// Check if master or admin
	if (!character.is_master && !user.is_admin) {
		throw error(403, 'Only masters and admins can toggle participation');
	}

	const presence_repository = getCharacterPresenceRepository();

	// Check if character is currently a spectator (no record, or record without the
	// persistent participation flag set)
	const current_presence = await presence_repository.findByCharacterAndLocation(character_id, location_id);
	const was_spectator = !current_presence || !current_presence.is_active_participant;

	// If already an active participant, nothing to do
	if (!was_spectator) {
		return json(
			{ success: true, was_spectator: false, message: 'Already active participant' },
			{ status: 200 }
		);
	}

	// Remove presence from any other location where character is active
	const all_presences = await presence_repository.findAllByCharacter(character_id);
	for (const presence of all_presences) {
		if (presence.location_id !== location_id) {
			try {
				await sseStore.broadcast(presence.location_id, SSE_EVENT.CHARACTER_LEFT, { character_id });
			} catch (err) {
				console.error(`Error broadcasting CHARACTER_LEFT from location ${presence.location_id}:`, err);
			}

			try {
				await presence_repository.remove(presence.location_id, character_id);
			} catch (err) {
				console.error(`Error removing presence from location ${presence.location_id}:`, err);
			}
			presenceStore.remove(character_id, presence.location_id);
		}
	}

	// Create presence record in new location (promote from spectator to participant)
	const character_connections = sseStore.getCharacterConnectionsByLocation(character_id, location_id);

	if (character_connections.length === 0) {
		throw error(400, 'No active SSE connection found. Please ensure you have an active connection to this location.');
	}

	const connection_id = character_connections[0].connection_id;

	try {
		await presence_repository.upsert(location_id, character_id, connection_id, true);
	} catch (err) {
		console.error('Error upserting character presence:', err);
		throw error(500, 'Failed to update presence');
	}

	// Sync with presenceStore
	presenceStore.syncWithSSE(character_id, location_id, connection_id, new Date());

	// Broadcast CHARACTER_JOINED to new location
	try {
		const character_data = await character_repository.getPublicCharacterById(character_id);
		if (character_data) {
			await sseStore.broadcast(location_id, SSE_EVENT.CHARACTER_JOINED, {
				character: {
					id: character_data.id,
					name: character_data.name,
					profile_thumbnail: character_data.profile_thumbnail
				}
			});
		}
	} catch (err) {
		console.error('Error broadcasting character joined event:', err);
	}

	return json({
		success: true,
		was_spectator: true
	});
};
