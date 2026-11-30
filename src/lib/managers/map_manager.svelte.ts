import type { MapLocationGroup, MapLocation, MapTransform, GroupedLocationsResponse } from '$lib/types/map';
import {
	MAP_MAX_SCALE,
	MAP_ZOOM_STEP,
	MAP_VIEWBOX_WIDTH,
	MAP_VIEWBOX_HEIGHT,
	MAP_TRANSITION_DURATION_MS,
	MAP_CACHE_TTL_MS,
	MAP_CACHE_KEY
} from '$lib/config/map';

const PERCENT_100 = 100;
const MAP_CACHE_ENABLED = import.meta.env.VITE_MAP_CACHE_ENABLED === 'true';

/** Cached data shape in localStorage */
interface CachedMapData {
	data: GroupedLocationsResponse;
	timestamp: number;
}

/**
 * Singleton state manager for the interactive map.
 * Manages transform (pan/zoom), location data, SVG loading, and viewport dimensions.
 */
class MapManager {
	private static instance: MapManager;

	// -- Transform state --
	transform: MapTransform = $state({ x: 0, y: 0, scale: 1 });
	is_dragging: boolean = $state(false);
	is_zooming: boolean = $state(false);
	private zoom_timer: ReturnType<typeof setTimeout> | null = null;

	// -- Location data --
	groups: MapLocationGroup[] = $state([]);
	ungrouped: MapLocation[] = $state([]);
	is_data_loaded: boolean = $state(false);
	data_error: string | null = $state(null);

	// -- SVG loading --
	svg_content: string | null = $state(null);
	svg_load_progress: number = $state(0);

	// -- Viewport dimensions (set by map_viewport via ResizeObserver) --
	viewport_width: number = $state(0);
	viewport_height: number = $state(0);

	// -- Highlight state for neighborhood overlays --
	hovered_group_handle: string | null = $state(null);

	private constructor() {}

	static getInstance = (): MapManager => {
		if (!MapManager.instance) {
			MapManager.instance = new MapManager();
		}
		return MapManager.instance;
	};

	/**
	 * Minimum scale that ensures the SVG covers the entire viewport (cover mode).
	 * Recalculated whenever viewport dimensions change.
	 */
	get min_scale(): number {
		if (this.viewport_width === 0 || this.viewport_height === 0) {
			return 1;
		}
		return Math.max(
			this.viewport_width / MAP_VIEWBOX_WIDTH,
			this.viewport_height / MAP_VIEWBOX_HEIGHT
		);
	}

	/**
	 * Fetch grouped location data from API, using localStorage cache when available
	 */
	loadLocations = async (): Promise<void> => {
		const cached = MAP_CACHE_ENABLED ? this.readCache() : null;
		if (cached) {
			this.groups = cached.groups;
			this.ungrouped = cached.ungrouped;
			this.is_data_loaded = true;
			return;
		}

		try {
			const response = await fetch('/api/locations/grouped');
			if (!response.ok) {
				this.data_error = `Errore nel caricamento delle location: ${response.status}`;
				return;
			}

			const data: GroupedLocationsResponse = await response.json();
			this.groups = data.groups;
			this.ungrouped = data.ungrouped;
			this.is_data_loaded = true;
			this.data_error = null;
			if (MAP_CACHE_ENABLED) {
				this.writeCache(data);
			}
		} catch (err) {
			this.data_error = 'Errore di rete nel caricamento delle location';
			console.error('MapManager.loadLocations error:', err);
		}
	};

	/** Zoom in by one step, centered on viewport center */
	zoomIn = (): void => {
		const new_scale = Math.min(this.transform.scale + MAP_ZOOM_STEP, MAP_MAX_SCALE);
		this.zoomToCenter(new_scale);
	};

	/** Zoom out by one step, centered on viewport center */
	zoomOut = (): void => {
		const new_scale = Math.max(this.transform.scale - MAP_ZOOM_STEP, this.min_scale);
		this.zoomToCenter(new_scale);
	};

	/**
	 * Zoom to a specific group's target area (reads coordinates from group data).
	 * Sets is_zooming flag during the CSS transition to delay label switching.
	 */
	zoomToGroup = (group_handle: string): void => {
		const group = this.groups.find((g) => g.handle === group_handle);
		if (!group || group.map_zoom_target_x === null || group.map_zoom_target_y === null || group.map_zoom_target_scale === null) {
			return;
		}

		const target_scale = Math.max(Math.min(group.map_zoom_target_scale, MAP_MAX_SCALE), this.min_scale);
		// Convert percentage coordinates (0-100) to viewBox pixel coordinates
		const center_x = (group.map_zoom_target_x / PERCENT_100) * MAP_VIEWBOX_WIDTH;
		const center_y = (group.map_zoom_target_y / PERCENT_100) * MAP_VIEWBOX_HEIGHT;

		this.is_zooming = true;
		if (this.zoom_timer !== null) {
			clearTimeout(this.zoom_timer);
		}

		this.transform = this.clampTransform({
			x: this.viewport_width / 2 - center_x * target_scale,
			y: this.viewport_height / 2 - center_y * target_scale,
			scale: target_scale
		});

		this.zoom_timer = setTimeout(() => {
			this.is_zooming = false;
			this.zoom_timer = null;
		}, MAP_TRANSITION_DURATION_MS);
	};

	/** Reset zoom to initial view (min_scale, centered) */
	resetZoom = (): void => {
		const scale = this.min_scale;
		this.transform = this.clampTransform({
			x: (this.viewport_width - MAP_VIEWBOX_WIDTH * scale) / 2,
			y: (this.viewport_height - MAP_VIEWBOX_HEIGHT * scale) / 2,
			scale
		});
	};

	/** Update transform with boundary clamping */
	setTransform = (t: MapTransform): void => {
		this.transform = this.clampTransform(t);
	};

	/** Set viewport dimensions (called by map_viewport on mount/resize) */
	setViewportDimensions = (width: number, height: number): void => {
		this.viewport_width = width;
		this.viewport_height = height;
	};

	/**
	 * Zoom toward a specific point in viewport coordinates.
	 * Used for mouse wheel zoom (zooms toward cursor position).
	 */
	zoomAtPoint = (viewport_x: number, viewport_y: number, new_scale: number): void => {
		const clamped_scale = Math.max(Math.min(new_scale, MAP_MAX_SCALE), this.min_scale);

		// Point in map coordinates before zoom
		const map_x = (viewport_x - this.transform.x) / this.transform.scale;
		const map_y = (viewport_y - this.transform.y) / this.transform.scale;

		// After zoom, that same map point should stay under the cursor
		const new_x = viewport_x - map_x * clamped_scale;
		const new_y = viewport_y - map_y * clamped_scale;

		this.transform = this.clampTransform({
			x: new_x,
			y: new_y,
			scale: clamped_scale
		});
	};

	/**
	 * Clamp transform to keep the map covering the viewport (cover mode).
	 * The scaled map must always be >= viewport in both dimensions.
	 */
	clampTransform = (t: MapTransform): MapTransform => {
		const scale = Math.max(Math.min(t.scale, MAP_MAX_SCALE), this.min_scale);
		const scaled_width = MAP_VIEWBOX_WIDTH * scale;
		const scaled_height = MAP_VIEWBOX_HEIGHT * scale;

		// Max translate: map edge aligned with viewport edge
		const min_x = this.viewport_width - scaled_width;
		const min_y = this.viewport_height - scaled_height;
		const max_x = 0;
		const max_y = 0;

		return {
			x: Math.max(min_x, Math.min(max_x, t.x)),
			y: Math.max(min_y, Math.min(max_y, t.y)),
			scale
		};
	};

	// -- Private helpers --

	/** Zoom centered on the viewport center */
	private zoomToCenter = (new_scale: number): void => {
		const center_x = this.viewport_width / 2;
		const center_y = this.viewport_height / 2;
		this.zoomAtPoint(center_x, center_y, new_scale);
	};

	/** Read cached location data from localStorage */
	private readCache = (): GroupedLocationsResponse | null => {
		try {
			const raw = localStorage.getItem(MAP_CACHE_KEY);
			if (!raw) {
				return null;
			}
			const cached: CachedMapData = JSON.parse(raw);
			const age = Date.now() - cached.timestamp;
			if (age > MAP_CACHE_TTL_MS) {
				localStorage.removeItem(MAP_CACHE_KEY);
				return null;
			}
			return cached.data;
		} catch {
			return null;
		}
	};

	/** Write location data to localStorage cache */
	private writeCache = (data: GroupedLocationsResponse): void => {
		try {
			const cached: CachedMapData = { data, timestamp: Date.now() };
			localStorage.setItem(MAP_CACHE_KEY, JSON.stringify(cached));
		} catch {
			// localStorage full or unavailable, ignore
		}
	};
}

export const mapManager = MapManager.getInstance();
