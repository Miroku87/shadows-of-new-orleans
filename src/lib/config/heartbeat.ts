// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2026-03-01
//

import { HEARTBEAT_IDLE_MINUTES, OFFLINE_MINUTES } from '$env/static/private';

/** Default idle threshold in minutes */
const DEFAULT_IDLE_MINUTES = 30;

/** Default offline threshold in minutes */
const DEFAULT_OFFLINE_MINUTES = 2;

/**
 * Get heartbeat configuration from environment variables
 */
export const getHeartbeatConfig = () => ({
	idle_threshold_minutes: parseInt(HEARTBEAT_IDLE_MINUTES || String(DEFAULT_IDLE_MINUTES)),
	offline_threshold_minutes: parseInt(OFFLINE_MINUTES || String(DEFAULT_OFFLINE_MINUTES))
});

export type HeartbeatConfig = ReturnType<typeof getHeartbeatConfig>;
