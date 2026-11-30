/**
 * Background job for enforcing scheduled login locks.
 * Checks every minute for locks that need enforcement.
 */

import { getLoginLockRepository } from '$lib/database/repository_factory';
import { systemSSEStore } from '$lib/server/system/sse_store';
import { sseStore } from '$lib/server/chat/sse_store';
import { SYSTEM_SSE_EVENT } from '$lib/types/system_sse';

// Tracks which lock has already been enforced to avoid repeating every minute
let last_enforced_lock_id: number | null = null;

/** Resets enforcement tracking state (for testing) */
export const resetEnforcementTracking = (): void => {
	last_enforced_lock_id = null;
};

/**
 * Simple hash for lock fingerprinting
 */
const hashCode = (str: string): number => {
	let hash = 0;
	for (let i = 0; i < str.length; i++) {
		const char = str.charCodeAt(i);
		hash = ((hash << 5) - hash) + char;
		hash = hash & hash; // Convert to 32bit integer
	}
	return hash;
};

/**
 * Checks for scheduled login locks that need enforcement.
 * If a lock's start_at has passed, disconnects unauthorized users.
 * If reopen_at has passed, deactivates the lock (handled by getActiveLock).
 */
export const checkScheduledLoginLock = async (): Promise<void> => {
	try {
		const lock_repo = getLoginLockRepository();
		const lock = await lock_repo.getActiveLock();

		// No active lock (getActiveLock auto-deactivates expired ones)
		if (!lock) {
			last_enforced_lock_id = null;
			return;
		}

		const now = new Date();

		// Lock hasn't started yet
		if (lock.start_at > now) {
			return;
		}

		// Lock is in effect - check if we already enforced this one
		const lock_fingerprint = `${lock.locked_by}_${lock.created_at.getTime()}`;
		const lock_id_hash = hashCode(lock_fingerprint);

		if (last_enforced_lock_id === lock_id_hash) {
			return;
		}

		// Enforce: disconnect unauthorized users
		const unauthorized_ids = await lock_repo.getUnauthorizedSessionCharacterIds(lock);

		if (unauthorized_ids.length > 0) {
			await systemSSEStore.broadcastToCharacters(
				unauthorized_ids,
				SYSTEM_SSE_EVENT.FORCE_REFRESH,
				{}
			);

			await lock_repo.deleteSessionsForCharacters(unauthorized_ids);

			sseStore.clearAll();

			console.log(`[Login Lock] Scheduled lock enforced: ${unauthorized_ids.length} users disconnected`);
		}

		last_enforced_lock_id = lock_id_hash;
	} catch (error) {
		console.error('Error in checkScheduledLoginLock:', error);
	}
};

/**
 * Start the login lock background job (checks every minute)
 */
export const startLoginLockJob = (): NodeJS.Timeout => {
	const interval = setInterval(
		() => {
			checkScheduledLoginLock();
		},
		60 * 1000 // 1 minute
	);

	// Run immediately on startup
	checkScheduledLoginLock();

	console.log('[Login Lock Job] Started (1min interval)');

	return interval;
};
