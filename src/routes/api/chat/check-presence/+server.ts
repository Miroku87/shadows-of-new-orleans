// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getCharacterPresenceRepository, getLocationRepository } from '$lib/database/repository_factory';

/**
 * GET /api/chat/check-presence?character_id=123&current_location_id=456
 * Check if character has active presence in a different location
 * Used to determine if player needs confirmation modal before joining a new location
 */
export const GET: RequestHandler = async ({ url }) => {
	const character_id_param = url.searchParams.get('character_id');
	const current_location_id_param = url.searchParams.get('current_location_id');

	if (!character_id_param || !current_location_id_param) {
		throw error(400, 'Missing character_id or current_location_id parameters');
	}

	const character_id = parseInt(character_id_param);
	const current_location_id = parseInt(current_location_id_param);

	if (isNaN(character_id) || isNaN(current_location_id)) {
		throw error(400, 'Invalid character_id or current_location_id');
	}

	const presence_repository = getCharacterPresenceRepository();

	// Get all presence records for this character
	const all_presences = await presence_repository.findAllByCharacter(character_id);

	// Check if character has active presence in a DIFFERENT location
	const other_location_presence = all_presences.find(p => p.location_id !== current_location_id);

	if (other_location_presence) {
		const location_repository = getLocationRepository();
		const location = await location_repository.findById(other_location_presence.location_id);

		return json({
			has_active_presence_elsewhere: true,
			other_location_id: other_location_presence.location_id,
			other_location_name: location?.name || null
		});
	}

	return json({
		has_active_presence_elsewhere: false,
		other_location_id: null,
		other_location_name: null
	});
};
