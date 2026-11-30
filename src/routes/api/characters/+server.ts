import { json, error } from '@sveltejs/kit';
import { CharacterRepository } from '$lib/database';
import type { RequestHandler } from './$types';
import { ROLE_PLAYER, type PaginatedCharactersResponse } from '$lib/types/character';
import { getHeartbeatConfig } from '$lib/config/heartbeat';

/**
 * Gets paginated list of characters with filtering and sorting
 */
export const GET: RequestHandler = async ({ url, locals }) => {
	try {
		// Check authentication
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const character_repo = new CharacterRepository();
		const user_role = locals.user.role;

		// Parse query parameters
		const search = url.searchParams.get('search') || undefined;
		const order_by = url.searchParams.get('order_by') as 'name' | 'race' | 'sub_race' | 'role' | 'status' | 'available_to_play' | 'location_name' | 'is_online' | undefined;
		const order_direction = url.searchParams.get('order_direction') as 'asc' | 'desc' | undefined;
		const limit = parseInt(url.searchParams.get('limit') || '20');
		const offset = parseInt(url.searchParams.get('offset') || '0');

		// Validate limit
		if (![20, 50, 100].includes(limit)) {
			return error(400, 'Limit deve essere 20, 50 o 100');
		}

		// Validate order_by
		const valid_order_by = ['name', 'race', 'sub_race', 'role', 'status', 'available_to_play', 'location_name', 'is_online'];
		if (order_by && !valid_order_by.includes(order_by)) {
			return error(400, 'order_by non valido');
		}

		// Validate order_direction
		if (order_direction && !['asc', 'desc'].includes(order_direction)) {
			return error(400, 'order_direction non valido');
		}

		// Determine if user sees only approved characters
		const approved_only = user_role === ROLE_PLAYER;
		const private_info = user_role !== ROLE_PLAYER;

		// Get character activity statuses based on heartbeat data
		const heartbeat_config = getHeartbeatConfig();
		const character_activity_statuses = await character_repo.getCharacterActivityStatuses(
			heartbeat_config.idle_threshold_minutes,
			heartbeat_config.offline_threshold_minutes
		);

		// Get paginated characters
		const { characters, total_count } = await character_repo.getCharactersPaginated({
			private: private_info,
			approved_only,
			search,
			order_by,
			order_direction,
			limit,
			offset,
			character_activity_statuses
		});

		const activity_array = Array.from(character_activity_statuses.entries()).map(
			([character_id, activity_status]) => ({ character_id, activity_status })
		);

		const response: PaginatedCharactersResponse = {
			characters,
			total_count,
			page: Math.floor(offset / limit),
			page_size: limit,
			character_activity_statuses: activity_array
		};

		return json(response);
	} catch (err) {
		console.error(`Error getting the characters:`, err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
