/**
 * SSE Event types for the system-wide real-time channel
 */
export type SystemSSEEventType =
	| 'connected'
	| 'keep-alive'
	| 'force_refresh';

/**
 * System SSE Event type constants for type-safe event broadcasting
 */
export const SYSTEM_SSE_EVENT = {
	CONNECTED: 'connected' as SystemSSEEventType,
	KEEP_ALIVE: 'keep-alive' as SystemSSEEventType,
	FORCE_REFRESH: 'force_refresh' as SystemSSEEventType,
} as const;
