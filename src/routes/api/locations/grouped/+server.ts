import { json, error } from '@sveltejs/kit';
import { getLocationRepository } from '$lib/database/repository_factory';
import type { RequestHandler } from './$types';
import type { MapLocationGroup, MapLocation, GroupedLocationsResponse } from '$lib/types/map';

const ERROR_MESSAGES = {
	UNAUTHORIZED: 'Non autorizzato'
} as const;

/**
 * Returns all locations grouped by location_group, with map coordinates.
 * Lightweight payload for the interactive map component.
 */
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user || !locals.session) {
		return error(401, ERROR_MESSAGES.UNAUTHORIZED);
	}

	const location_repo = getLocationRepository();

	const all_groups = await location_repo.findAllGroups();
	const all_locations = await location_repo.findAll();

	const groups: MapLocationGroup[] = [];

	for (const group of all_groups) {
		const group_locations: MapLocation[] = all_locations
			.filter((loc) => loc.location_group_id === group.id)
			.map((loc) => ({
				id: loc.id,
				handle: loc.handle,
				name: loc.name,
				type: loc.type,
				map_x: loc.map_x ?? null,
				map_y: loc.map_y ?? null
			}));

		groups.push({
			id: group.id,
			handle: group.handle,
			name: group.name,
			locations: group_locations,
			map_x: group.map_x ?? null,
			map_y: group.map_y ?? null,
			map_zoom_target_x: group.map_zoom_target_x ?? null,
			map_zoom_target_y: group.map_zoom_target_y ?? null,
			map_zoom_target_scale: group.map_zoom_target_scale ?? null
		});
	}

	const grouped_location_ids = new Set(
		all_locations
			.filter((loc) => loc.location_group_id !== null)
			.map((loc) => loc.id)
	);

	const ungrouped: MapLocation[] = all_locations
		.filter((loc) => !grouped_location_ids.has(loc.id))
		.map((loc) => ({
			id: loc.id,
			handle: loc.handle,
			name: loc.name,
			type: loc.type,
			map_x: loc.map_x ?? null,
			map_y: loc.map_y ?? null
		}));

	const response: GroupedLocationsResponse = { groups, ungrouped };

	return json(response, {
		headers: {
			'Cache-Control': 'public, max-age=3600'
		}
	});
};
