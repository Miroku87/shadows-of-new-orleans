// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { describe, it, expect, beforeEach } from 'vitest';
import { presenceStore, type PresenceData } from '$lib/server/chat/presence_store';

/**
 * Tests for Presence Store
 * Tests in-memory store for volatile presence states (is_writing, online status)
 */
describe('Presence Store', () => {
	beforeEach(() => {
		// Clear all presences before each test
		presenceStore.clear();
	});

	describe('upsert', () => {
		it('should create a new presence', () => {
			presenceStore.upsert(1, 100, { is_writing: false });

			const presence = presenceStore.get(1, 100);

			expect(presence).toBeTruthy();
			expect(presence?.character_id).toBe(1);
			expect(presence?.location_id).toBe(100);
			expect(presence?.is_writing).toBe(false);
			expect(presence?.last_activity_at).toBeInstanceOf(Date);
		});

		it('should update existing presence', () => {
			presenceStore.upsert(1, 100, { is_writing: false });
			presenceStore.upsert(1, 100, { is_writing: true });

			const presence = presenceStore.get(1, 100);

			expect(presence?.is_writing).toBe(true);
		});

		it('should update last_activity_at when upserting', () => {
			presenceStore.upsert(1, 100, { is_writing: false });
			const first_activity = presenceStore.get(1, 100)?.last_activity_at;

			// Wait a tiny bit to ensure time difference
			const start = Date.now();
			while (Date.now() - start < 5) {
				// Busy wait for 5ms
			}

			presenceStore.upsert(1, 100, { is_writing: true });
			const second_activity = presenceStore.get(1, 100)?.last_activity_at;

			expect(second_activity).toBeTruthy();
			expect(first_activity).toBeTruthy();
			expect(second_activity!.getTime()).toBeGreaterThan(first_activity!.getTime());
		});

		it('should set connection_id if provided', () => {
			presenceStore.upsert(1, 100, { is_writing: false, connection_id: 'conn-123' });

			const presence = presenceStore.get(1, 100);

			expect(presence?.connection_id).toBe('conn-123');
		});
	});

	describe('setWriting', () => {
		it('should set writing status for existing presence', () => {
			presenceStore.upsert(1, 100, { is_writing: false });
			presenceStore.setWriting(1, 100, true);

			const presence = presenceStore.get(1, 100);

			expect(presence?.is_writing).toBe(true);
		});

		it('should create new presence with writing status if not exists', () => {
			presenceStore.setWriting(1, 100, true);

			const presence = presenceStore.get(1, 100);

			expect(presence).toBeTruthy();
			expect(presence?.is_writing).toBe(true);
		});

		it('should update last_activity_at when setting writing', () => {
			presenceStore.upsert(1, 100, { is_writing: false });
			const first_activity = presenceStore.get(1, 100)?.last_activity_at;

			// Wait a tiny bit
			const start = Date.now();
			while (Date.now() - start < 5) {
				// Busy wait for 5ms
			}

			presenceStore.setWriting(1, 100, true);
			const second_activity = presenceStore.get(1, 100)?.last_activity_at;

			expect(second_activity!.getTime()).toBeGreaterThan(first_activity!.getTime());
		});
	});

	describe('getByLocation', () => {
		it('should return all presences for a location', () => {
			presenceStore.upsert(1, 100, { is_writing: false });
			presenceStore.upsert(2, 100, { is_writing: true });
			presenceStore.upsert(3, 200, { is_writing: false });

			const presences = presenceStore.getByLocation(100);

			expect(presences.length).toBe(2);
			expect(presences.some((p) => p.character_id === 1)).toBe(true);
			expect(presences.some((p) => p.character_id === 2)).toBe(true);
			expect(presences.some((p) => p.character_id === 3)).toBe(false);
		});

		it('should return empty array for location with no presences', () => {
			const presences = presenceStore.getByLocation(999);

			expect(presences).toEqual([]);
		});
	});

	describe('get', () => {
		it('should return specific presence', () => {
			presenceStore.upsert(1, 100, { is_writing: false });

			const presence = presenceStore.get(1, 100);

			expect(presence).toBeTruthy();
			expect(presence?.character_id).toBe(1);
			expect(presence?.location_id).toBe(100);
		});

		it('should return null for non-existent presence', () => {
			const presence = presenceStore.get(999, 999);

			expect(presence).toBeNull();
		});
	});

	describe('hasConnection', () => {
		it('should return true when presence has connection_id', () => {
			presenceStore.upsert(1, 100, { is_writing: false, connection_id: 'conn-123' });

			const has_connection = presenceStore.hasConnection(1, 100);

			expect(has_connection).toBe(true);
		});

		it('should return false when presence has no connection_id', () => {
			presenceStore.upsert(1, 100, { is_writing: false });

			const has_connection = presenceStore.hasConnection(1, 100);

			expect(has_connection).toBe(false);
		});

		it('should return false when presence does not exist', () => {
			const has_connection = presenceStore.hasConnection(999, 999);

			expect(has_connection).toBe(false);
		});
	});

	describe('remove', () => {
		it('should remove existing presence', () => {
			presenceStore.upsert(1, 100, { is_writing: false });

			presenceStore.remove(1, 100);

			const presence = presenceStore.get(1, 100);
			expect(presence).toBeNull();
		});

		it('should not throw when removing non-existent presence', () => {
			expect(() => {
				presenceStore.remove(999, 999);
			}).not.toThrow();
		});
	});

	describe('removeInactive', () => {
		it('should remove presences older than inactivity threshold', () => {
			// Create presences with different ages
			presenceStore.upsert(1, 100, { is_writing: false });
			presenceStore.upsert(2, 100, { is_writing: false });

			// Manually set old last_activity for first presence
			const old_date = new Date();
			old_date.setHours(old_date.getHours() - 13); // 13 hours ago

			const presence = presenceStore.get(1, 100);
			if (presence) {
				presence.last_activity_at = old_date;
			}

			// Remove inactive (12 hours threshold)
			const removed = presenceStore.removeInactive(12);

			expect(removed.length).toBe(1);
			expect(removed[0].character_id).toBe(1);
			expect(removed[0].location_id).toBe(100);

			// Verify first presence removed, second still there
			expect(presenceStore.get(1, 100)).toBeNull();
			expect(presenceStore.get(2, 100)).toBeTruthy();
		});

		it('should not remove presences within inactivity threshold', () => {
			presenceStore.upsert(1, 100, { is_writing: false });
			presenceStore.upsert(2, 100, { is_writing: false });

			const removed = presenceStore.removeInactive(12);

			expect(removed.length).toBe(0);
			expect(presenceStore.count()).toBe(2);
		});

		it('should return array of removed character/location pairs', () => {
			presenceStore.upsert(1, 100, { is_writing: false });
			presenceStore.upsert(2, 200, { is_writing: false });

			// Set both to be old
			for (const presence of presenceStore.getAll()) {
				const old_date = new Date();
				old_date.setHours(old_date.getHours() - 13);
				presence.last_activity_at = old_date;
			}

			const removed = presenceStore.removeInactive(12);

			expect(removed.length).toBe(2);
			expect(removed).toContainEqual({ character_id: 1, location_id: 100 });
			expect(removed).toContainEqual({ character_id: 2, location_id: 200 });
		});
	});

	describe('setConnectionId', () => {
		it('should set connection ID for existing presence', () => {
			presenceStore.upsert(1, 100, { is_writing: false });

			presenceStore.setConnectionId(1, 100, 'conn-456');

			const presence = presenceStore.get(1, 100);
			expect(presence?.connection_id).toBe('conn-456');
		});

		it('should update last_activity_at when setting connection ID', () => {
			presenceStore.upsert(1, 100, { is_writing: false });
			const first_activity = presenceStore.get(1, 100)?.last_activity_at;

			// Wait a tiny bit
			const start = Date.now();
			while (Date.now() - start < 5) {
				// Busy wait for 5ms
			}

			presenceStore.setConnectionId(1, 100, 'conn-456');
			const second_activity = presenceStore.get(1, 100)?.last_activity_at;

			expect(second_activity!.getTime()).toBeGreaterThan(first_activity!.getTime());
		});

		it('should not create presence if it does not exist', () => {
			presenceStore.setConnectionId(999, 999, 'conn-456');

			const presence = presenceStore.get(999, 999);
			expect(presence).toBeNull();
		});
	});

	describe('getAll', () => {
		it('should return all presences', () => {
			presenceStore.upsert(1, 100, { is_writing: false });
			presenceStore.upsert(2, 100, { is_writing: true });
			presenceStore.upsert(3, 200, { is_writing: false });

			const all_presences = presenceStore.getAll();

			expect(all_presences.length).toBe(3);
		});

		it('should return empty array when no presences', () => {
			const all_presences = presenceStore.getAll();

			expect(all_presences).toEqual([]);
		});
	});

	describe('count', () => {
		it('should return correct count of presences', () => {
			expect(presenceStore.count()).toBe(0);

			presenceStore.upsert(1, 100, { is_writing: false });
			expect(presenceStore.count()).toBe(1);

			presenceStore.upsert(2, 100, { is_writing: false });
			expect(presenceStore.count()).toBe(2);

			presenceStore.remove(1, 100);
			expect(presenceStore.count()).toBe(1);
		});
	});

	describe('clear', () => {
		it('should remove all presences', () => {
			presenceStore.upsert(1, 100, { is_writing: false });
			presenceStore.upsert(2, 100, { is_writing: false });
			presenceStore.upsert(3, 200, { is_writing: false });

			presenceStore.clear();

			expect(presenceStore.count()).toBe(0);
			expect(presenceStore.getAll()).toEqual([]);
		});
	});
});
