import { GAME_MANUAL_URL, GAME_MANUAL_CACHE_TTL_MINUTES } from '$env/static/private';

const DEFAULT_CACHE_TTL_MINUTES = 60;

/** Get game manual configuration from environment variables */
export const getGameManualConfig = () => ({
	url: GAME_MANUAL_URL || '',
	cache_ttl_ms: parseInt(GAME_MANUAL_CACHE_TTL_MINUTES || String(DEFAULT_CACHE_TTL_MINUTES)) * 60 * 1000
});

export type GameManualConfig = ReturnType<typeof getGameManualConfig>;
