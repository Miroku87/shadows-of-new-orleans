// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { getCharacterPresenceRepository } from '$lib/database/repository_factory';
import { sseStore } from './sse_store';
import { presenceStore } from './presence_store';
import { getChatConfig } from '$config/chat_server';
import { SSE_EVENT } from '$lib/types/sse';
import { ACTIVITY_STATUS_IDLE, ACTIVITY_STATUS_OFFLINE } from '$config';

/**
 * Cleanup job: updates activity statuses and removes old presence records
 * Transitions:
 * - online (green) → idle (yellow): after CHAT_IDLE_MINUTES of inactivity (30 min)
 * - idle (yellow) → offline (red): after CHAT_CONNECTION_INACTIVITY_MINUTES (60 min)
 * - Remove from DB: after CHAT_PRESENCE_REMOVAL_HOURS (12 hours)
 *
 * Run every 5 minutes
 */
export const cleanupInactivePresences = async (): Promise<void> => {
	try {
		const config = getChatConfig();
		const presence_repository = getCharacterPresenceRepository();

		// NOTE: presence records are intentionally NOT removed just because their
		// SSE connection dropped. Active participation is persistent and must
		// survive transient network drops and tab reopenings; a disconnected
		// participant simply stops appearing in the live "online" list (handled by
		// the stream CHARACTER_LEFT broadcast). Records are removed only on logout,
		// on switching location, or by the 12h inactivity cleanup below.

		// 1. Find characters that transitioned from online → idle (30 min inactivity)
		const idle_characters = await presence_repository.findInactiveFor(config.idle_minutes);

		for (const char of idle_characters) {
			// Broadcast only if has SSE connection still active
			const has_connection = sseStore.hasConnection(char.character_id, char.location_id);

			if (has_connection) {
				// Character is connected but idle
				await sseStore.broadcast(char.location_id, SSE_EVENT.CHARACTER_ACTIVITY_CHANGED, {
					character_id: char.character_id,
					activity_status: ACTIVITY_STATUS_IDLE,
					has_connection: true
				});
			}
		}

		// 2. Find characters that transitioned from idle → offline (60 min inactivity)
		const offline_characters = await presence_repository.findInactiveFor(
			config.connection_inactivity_minutes
		);

		for (const char of offline_characters) {
			await sseStore.broadcast(char.location_id, SSE_EVENT.CHARACTER_ACTIVITY_CHANGED, {
				character_id: char.character_id,
				activity_status: ACTIVITY_STATUS_OFFLINE,
				has_connection: false
			});
		}

		// 3. Remove very old records from DB (12 hours = 720 minutes)
		const removal_minutes = config.presence_removal_hours * 60;
		await presence_repository.removeInactive(removal_minutes);

		// 4. Clean up in-memory presence store (same 12 hour threshold)
		presenceStore.removeInactive(config.presence_removal_hours);

		// Log summary if any changes occurred
		const total_changes = idle_characters.length + offline_characters.length;
		if (total_changes > 0) {
			console.log(
				`[Chat Cleanup] ${idle_characters.length} → idle, ${offline_characters.length} → offline at ${new Date().toISOString()}`
			);
		}
	} catch (error) {
		console.error('Error in cleanupInactivePresences:', error);
	}
};

/**
 * Start chat background jobs (presence cleanup every 5 minutes)
 */
export const startBackgroundJobs = (): NodeJS.Timeout => {
	const interval = setInterval(
		() => {
			cleanupInactivePresences();
		},
		5 * 60 * 1000 // 5 minutes
	);

	// Run immediately on startup
	cleanupInactivePresences();

	console.log('[Chat Background Jobs] Started: presence cleanup (5min)');

	return interval;
};

/**
 * Stop chat background jobs
 */
export const stopBackgroundJobs = (interval: NodeJS.Timeout): void => {
	clearInterval(interval);
};
