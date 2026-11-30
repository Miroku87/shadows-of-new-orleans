// ===== ZOOM CONFIGURATION =====

/** Maximum zoom scale */
export const MAP_MAX_SCALE = 10;

/** Zoom step per button click */
export const MAP_ZOOM_STEP = 0.5;

/** Zoom level threshold: below shows group labels, above shows location labels */
export const MAP_ZOOM_THRESHOLD = 5;

/** Duration of label opacity transition in milliseconds */
export const MAP_LABEL_TRANSITION_MS = 150;

/** Duration of zoom/pan CSS transition in milliseconds */
export const MAP_TRANSITION_DURATION_MS = 300;

/** Wheel zoom sensitivity multiplier */
export const MAP_WHEEL_ZOOM_SENSITIVITY = 0.01;

/** Pan distance per keyboard arrow press in pixels */
export const MAP_KEYBOARD_PAN_STEP = 50;

// ===== SVG DIMENSIONS =====

/** SVG viewBox width */
export const MAP_VIEWBOX_WIDTH = 663.61;

/** SVG viewBox height */
export const MAP_VIEWBOX_HEIGHT = 439.23;

// ===== LOADING =====

/** URL of the SVG map file */
export const MAP_SVG_URL = '/ui/map/map.svg';

// ===== SPECIAL GROUPS =====

/** Group ID for "Altre Chat" -- always visible regardless of zoom level */
export const MAP_ALWAYS_VISIBLE_GROUP_ID = 6;

// ===== CACHE =====

/** Cache TTL for location data in milliseconds (1 hour) */
export const MAP_CACHE_TTL_MS = 3_600_000;

/** localStorage key for cached map data */
export const MAP_CACHE_KEY = 'map_locations_cache';
