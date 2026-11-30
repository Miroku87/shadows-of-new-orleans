// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

/**
 * Activity status constants for character presence in chat
 */

export const ACTIVITY_STATUS_ONLINE = 'online';
export const ACTIVITY_STATUS_IDLE = 'idle';
export const ACTIVITY_STATUS_OFFLINE = 'offline';

export type ActivityStatus =
	| typeof ACTIVITY_STATUS_ONLINE
	| typeof ACTIVITY_STATUS_IDLE
	| typeof ACTIVITY_STATUS_OFFLINE;
