// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2026-03-01
//

/** Heartbeat interval in milliseconds (how often client pings the server) */
export const HEARTBEAT_INTERVAL_MS = 60_000;

/** User activity events to track for idle detection */
export const HEARTBEAT_ACTIVITY_EVENTS = [
	'mousemove',
	'keydown',
	'mousedown',
	'touchstart',
	'scroll',
	'click'
] as const;

/** Throttle interval for activity event detection (ms) */
export const HEARTBEAT_ACTIVITY_THROTTLE_MS = 5_000;
