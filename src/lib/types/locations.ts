// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import type { LocationMasterNote } from './chat';

/**
 * Location group (quartiere/area)
 */
export interface LocationGroup {
	id: number;
	handle: string;
	name: string;
	description: string;
	image_url: string | null;
	map_x: number | null;
	map_y: number | null;
	map_zoom_target_x: number | null;
	map_zoom_target_y: number | null;
	map_zoom_target_scale: number | null;
	created_at: Date;
	updated_at: Date;
}

/**
 * Location type
 */
export type LocationType = 'public' | 'private';

/**
 * Location type constants
 */
export const LOCATION_TYPE = {
	PUBLIC: 'public' as LocationType,
	PRIVATE: 'private' as LocationType
} as const;

/**
 * Location (place where chat happens)
 */
export interface Location {
	id: number;
	location_group_id: number | null;
	handle: string;
	name: string;
	description: string;
	image_url: string | null;
	map_x: number | null;
	map_y: number | null;
	type: LocationType;
	max_message_length: number | null;
	created_at: Date;
	updated_at: Date;

	// Relations (populated by backend)
	location_group?: LocationGroup | null;
	master_notes?: LocationMasterNote[];
}

// ===== REPOSITORY DATA TYPES =====

/**
 * Data for creating a new location
 */
export interface CreateLocationData {
	location_group_id?: number | null;
	handle: string;
	name: string;
	description: string;
	image_url?: string | null;
	map_x?: number | null;
	map_y?: number | null;
	type: LocationType;
	max_message_length?: number | null;
}

/**
 * Data for updating a location
 */
export interface UpdateLocationData {
	location_group_id?: number | null;
	handle?: string;
	name?: string;
	description?: string;
	image_url?: string | null;
	map_x?: number | null;
	map_y?: number | null;
	type?: LocationType;
	max_message_length?: number | null;
}

/**
 * Data for creating a new location group
 */
export interface CreateLocationGroupData {
	handle: string;
	name: string;
	description: string;
	image_url?: string | null;
	map_x?: number | null;
	map_y?: number | null;
	map_zoom_target_x?: number | null;
	map_zoom_target_y?: number | null;
	map_zoom_target_scale?: number | null;
}

/**
 * Data for updating a location group
 */
export interface UpdateLocationGroupData {
	handle?: string;
	name?: string;
	description?: string;
	image_url?: string | null;
	map_x?: number | null;
	map_y?: number | null;
	map_zoom_target_x?: number | null;
	map_zoom_target_y?: number | null;
	map_zoom_target_scale?: number | null;
}
