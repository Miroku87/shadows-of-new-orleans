// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CharacterPresenceRepository } from '$lib/database/repositories/character_presence_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { LOCATION_TYPE } from '$lib/types/locations';
import { sseStore } from '$lib/server/chat/sse_store';
import { cleanupInactivePresences } from '$lib/server/chat/background_jobs';

/**
 * Tests for Background Jobs
 * Tests the periodic cleanup of inactive character presences
 */
describe('Background Jobs', () => {
	let presence_repository: CharacterPresenceRepository;
	let location_repository: LocationRepository;
	let character_repository: CharacterRepository;

	let test_location_id: number;
	let test_character_id: number;

	beforeEach(async () => {
		presence_repository = new CharacterPresenceRepository();
		location_repository = new LocationRepository();
		character_repository = new CharacterRepository();

		// Clear SSE store
		sseStore.clearAll();

		// Create test location
		const location = await location_repository.create({
			handle: `test-bg-job-location-${Date.now()}`,
			name: `Test Background Job Location ${Date.now()}`,
			description: 'Location for background job tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location_id = location!.id;

		// Create test character
		test_character_id = await character_repository.createCharacter({
			email: `test-bg-job-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestBGJob-${Date.now()}`
		});
	});

	afterEach(async () => {
		// Cleanup - CASCADE will handle presence automatically
		try {
			// Cleanup main test character (CASCADE handles presence)
			if (test_character_id) {
				try {
					await character_repository.deleteCharacter(test_character_id);
				} catch (error) {
					console.error(`Failed to delete main character:`, error);
				}
			}

			// Cleanup main test location (CASCADE handles remaining data)
			if (test_location_id) {
				try {
					await location_repository.delete(test_location_id);
				} catch (error) {
					console.error(`Failed to delete main location:`, error);
				}
			}
		} finally {
			// Clear SSE store
			sseStore.clearAll();
		}
	});

	describe('cleanupInactivePresences', () => {
		it('should remove presence beyond presence_removal_hours threshold', async () => {
			// Create presence
			await presence_repository.upsert(test_location_id, test_character_id);

			// Verify presence exists
			let presences = await presence_repository.findByLocation(test_location_id);
			expect(presences.length).toBe(1);

			// Manually set last_activity to past (beyond 12 hours threshold)
			// Cleanup removes presences older than presence_removal_hours (default: 12 hours)
			const removal_hours = 12;
			const removal_minutes = removal_hours * 60; // 720 minutes

			// Simulate old last_activity by directly updating the database
			const old_date = new Date();
			old_date.setMinutes(old_date.getMinutes() - (removal_minutes + 10)); // 730 minutes ago

			// Update last_activity to be old
			await presence_repository.updateLastActivityToDate(
				test_location_id,
				test_character_id,
				old_date
			);

			// Run cleanup
			await cleanupInactivePresences();

			// Verify presence was removed
			presences = await presence_repository.findByLocation(test_location_id);
			expect(presences.length).toBe(0);
		});

		it('should broadcast character_activity_changed to offline when presence becomes inactive', async () => {
			const mock_writer = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			// Add SSE connection
			sseStore.addConnection({
				location_id: test_location_id,
				character_id: test_character_id,
				writer: mock_writer
			});

			// Create presence
			await presence_repository.upsert(test_location_id, test_character_id);

			// Create second character to watch the broadcast
			const watcher_character_id = await character_repository.createCharacter({
				email: `test-bg-job-watcher-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `TestBGJobWatcher-${Date.now()}`
			});

			const watcher_writer = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			sseStore.addConnection({
				location_id: test_location_id,
				character_id: watcher_character_id,
				writer: watcher_writer
			});

			try {
				// Set old last_activity (beyond 60 min = offline threshold)
				const offline_minutes = 60; // connection_inactivity_minutes
				const old_date = new Date();
				old_date.setMinutes(old_date.getMinutes() - (offline_minutes + 10));

				await presence_repository.updateLastActivityToDate(
					test_location_id,
					test_character_id,
					old_date
				);

				// Run cleanup
				await cleanupInactivePresences();

				// Watcher should receive character_activity_changed to offline event
				expect(watcher_writer.write).toHaveBeenCalled();
			} finally {
				// Cleanup watcher character
				await character_repository.deleteCharacter(watcher_character_id);
			}
		});

		it('should not remove presence within presence_removal_hours threshold', async () => {
			// Create presence
			await presence_repository.upsert(test_location_id, test_character_id);

			// Verify presence exists
			let presences = await presence_repository.findByLocation(test_location_id);
			expect(presences.length).toBe(1);

			// Run cleanup (presence is recent, should not be removed)
			await cleanupInactivePresences();

			// Verify presence still exists (not removed unless > 12 hours old)
			presences = await presence_repository.findByLocation(test_location_id);
			expect(presences.length).toBe(1);
		});

		it('should NOT remove a disconnected active participant before the 12h threshold', async () => {
			// Active participant with a DB record but NO live SSE connection
			// (sseStore was cleared in beforeEach). This simulates a network drop /
			// closed tab: participation must persist and NOT be downgraded early.
			await presence_repository.upsert(test_location_id, test_character_id, 'conn-1', true);

			// Simulate activity older than the old 5-minute sweep but well within 12h
			const old_date = new Date();
			old_date.setMinutes(old_date.getMinutes() - 30);
			await presence_repository.updateLastActivityToDate(
				test_location_id,
				test_character_id,
				old_date
			);

			// Run cleanup
			await cleanupInactivePresences();

			// Presence must still exist and remain an active participant
			const presences = await presence_repository.findByLocation(test_location_id);
			expect(presences.length).toBe(1);
			expect(presences[0].is_active_participant).toBe(true);
		});
	});
});
