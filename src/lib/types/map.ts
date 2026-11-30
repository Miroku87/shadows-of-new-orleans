import type { LocationType } from './locations';

/** Minimal location data for map display */
export interface MapLocation {
	id: number;
	handle: string;
	name: string;
	type: LocationType;
	map_x: number | null;
	map_y: number | null;
}

/** Location group with child locations for map display */
export interface MapLocationGroup {
	id: number;
	handle: string;
	name: string;
	locations: MapLocation[];
	map_x: number | null;
	map_y: number | null;
	map_zoom_target_x: number | null;
	map_zoom_target_y: number | null;
	map_zoom_target_scale: number | null;
}

/** API response from /api/locations/grouped */
export interface GroupedLocationsResponse {
	groups: MapLocationGroup[];
	ungrouped: MapLocation[];
}

/** A 2D point on the SVG viewBox coordinate system */
export interface MapPoint {
	x: number;
	y: number;
}

/** Transform state for the map viewport */
export interface MapTransform {
	x: number;
	y: number;
	scale: number;
}
