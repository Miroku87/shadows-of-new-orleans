import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { database_connection } from '$lib/database/connection';
import { characters } from '$lib/database/schema';
import { eq, sql } from 'drizzle-orm';
import {
	ACTIVITY_STATUS_ONLINE,
	ACTIVITY_STATUS_IDLE
} from '$lib/config/chat_presence';

describe('CharacterRepository - Heartbeat', () => {
	let repository: CharacterRepository;
	let created_character_ids: number[] = [];

	/**
	 * Helper to create a test character
	 */
	const createTestCharacter = async (name?: string): Promise<number> => {
		const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
		const character_id = await repository.createCharacter({
			email: `heartbeat-test-${suffix}@test.com`,
			password: 'testpassword123',
			name: name ?? `HBTestChar-${suffix}`
		});
		created_character_ids.push(character_id);
		return character_id;
	};

	/**
	 * Helper to get raw character data from DB
	 */
	const getRawCharacter = async (character_id: number) => {
		const db = database_connection.getDB();
		const rows = await db
			.select({
				last_seen_at: characters.last_seen_at,
				last_active_at: characters.last_active_at
			})
			.from(characters)
			.where(eq(characters.id, character_id));
		return rows[0] ?? null;
	};

	/**
	 * Helper to set heartbeat timestamps using DB-relative offsets (minutes ago).
	 * Uses SQL NOW() to avoid Node.js/MariaDB timezone mismatch.
	 */
	const setHeartbeatTimestamps = async (
		character_id: number,
		seen_minutes_ago: number,
		active_minutes_ago: number | null
	) => {
		const db = database_connection.getDB();
		await db
			.update(characters)
			.set({
				last_seen_at: sql`DATE_SUB(NOW(), INTERVAL ${seen_minutes_ago} MINUTE)`,
				last_active_at: active_minutes_ago !== null
					? sql`DATE_SUB(NOW(), INTERVAL ${active_minutes_ago} MINUTE)`
					: null
			})
			.where(eq(characters.id, character_id));
	};

	beforeEach(() => {
		repository = new CharacterRepository();
		created_character_ids = [];
	});

	afterEach(async () => {
		for (const character_id of created_character_ids) {
			try {
				await repository.deleteCharacter(character_id);
			} catch {
				// Character might have already been deleted
			}
		}
		created_character_ids = [];
	});

	describe('updateHeartbeat', () => {
		it('should update last_seen_at when called with is_active false', async () => {
			const character_id = await createTestCharacter();

			// Verify columns are null initially
			const before = await getRawCharacter(character_id);
			expect(before?.last_seen_at).toBeNull();
			expect(before?.last_active_at).toBeNull();

			await repository.updateHeartbeat(character_id, false);

			const after = await getRawCharacter(character_id);
			expect(after?.last_seen_at).not.toBeNull();
			expect(after?.last_active_at).toBeNull();
		});

		it('should update both last_seen_at and last_active_at when called with is_active true', async () => {
			const character_id = await createTestCharacter();

			await repository.updateHeartbeat(character_id, true);

			const after = await getRawCharacter(character_id);
			expect(after?.last_seen_at).not.toBeNull();
			expect(after?.last_active_at).not.toBeNull();
		});

		it('should update timestamps on successive calls', async () => {
			const character_id = await createTestCharacter();

			await repository.updateHeartbeat(character_id, true);
			const first = await getRawCharacter(character_id);

			// Small delay to ensure timestamps differ
			await new Promise(resolve => setTimeout(resolve, 50));

			await repository.updateHeartbeat(character_id, true);
			const second = await getRawCharacter(character_id);

			expect(second?.last_seen_at).not.toBeNull();
			// Timestamps should be equal or later
			expect(new Date(second!.last_seen_at!).getTime())
				.toBeGreaterThanOrEqual(new Date(first!.last_seen_at!).getTime());
		});

		it('should not overwrite last_active_at when is_active is false', async () => {
			const character_id = await createTestCharacter();

			// First call: set both timestamps
			await repository.updateHeartbeat(character_id, true);
			const after_active = await getRawCharacter(character_id);
			const active_timestamp = new Date(after_active!.last_active_at!).getTime();

			// Second call: only update last_seen_at
			await repository.updateHeartbeat(character_id, false);
			const after_inactive = await getRawCharacter(character_id);

			expect(new Date(after_inactive!.last_active_at!).getTime()).toBe(active_timestamp);
		});
	});

	describe('clearHeartbeat', () => {
		it('should set last_seen_at far in the past so character appears offline', async () => {
			const character_id = await createTestCharacter();

			// Set recent heartbeat first
			await repository.updateHeartbeat(character_id, true);
			const before = await getRawCharacter(character_id);
			expect(before?.last_seen_at).not.toBeNull();

			await repository.clearHeartbeat(character_id);

			const after = await getRawCharacter(character_id);
			expect(after?.last_seen_at).not.toBeNull();
			// last_seen_at should be at least 30 minutes in the past (set to 1 hour ago)
			const diff_minutes = (Date.now() - new Date(after!.last_seen_at!).getTime()) / 60_000;
			expect(diff_minutes).toBeGreaterThan(30);
		});

		it('should not modify last_active_at', async () => {
			const character_id = await createTestCharacter();

			await repository.updateHeartbeat(character_id, true);
			const before = await getRawCharacter(character_id);
			const active_timestamp = new Date(before!.last_active_at!).getTime();

			await repository.clearHeartbeat(character_id);

			const after = await getRawCharacter(character_id);
			expect(new Date(after!.last_active_at!).getTime()).toBe(active_timestamp);
		});
	});

	describe('getCharacterActivityStatuses', () => {
		it('should return ONLINE for character with recent heartbeat and recent activity', async () => {
			const character_id = await createTestCharacter();
			await repository.updateHeartbeat(character_id, true);

			const statuses = await repository.getCharacterActivityStatuses(30, 2);

			expect(statuses.get(character_id)).toBe(ACTIVITY_STATUS_ONLINE);
		});

		it('should return IDLE for character with recent heartbeat but old activity', async () => {
			const character_id = await createTestCharacter();

			// Set last_seen_at to now (0 min ago), but last_active_at to 40 minutes ago
			await setHeartbeatTimestamps(character_id, 0, 40);

			const statuses = await repository.getCharacterActivityStatuses(30, 2);

			expect(statuses.get(character_id)).toBe(ACTIVITY_STATUS_IDLE);
		});

		it('should not include character with old last_seen_at (offline)', async () => {
			const character_id = await createTestCharacter();

			// Set last_seen_at to 10 minutes ago (beyond 2 min offline threshold)
			await setHeartbeatTimestamps(character_id, 10, 10);

			const statuses = await repository.getCharacterActivityStatuses(30, 2);

			expect(statuses.has(character_id)).toBe(false);
		});

		it('should not include character without heartbeat data', async () => {
			const character_id = await createTestCharacter();
			// No heartbeat sent -- both columns are null

			const statuses = await repository.getCharacterActivityStatuses(30, 2);

			expect(statuses.has(character_id)).toBe(false);
		});

		it('should return IDLE when last_active_at is null but last_seen_at is recent', async () => {
			const character_id = await createTestCharacter();

			await setHeartbeatTimestamps(character_id, 0, null);

			const statuses = await repository.getCharacterActivityStatuses(30, 2);

			expect(statuses.get(character_id)).toBe(ACTIVITY_STATUS_IDLE);
		});

		it('should handle multiple characters in different states', async () => {
			const online_id = await createTestCharacter('OnlineChar');
			const idle_id = await createTestCharacter('IdleChar');
			const offline_id = await createTestCharacter('OfflineChar');

			// Online: recent seen + recent active
			await repository.updateHeartbeat(online_id, true);

			// Idle: recent seen (0 min ago) but old active (40 min ago)
			await setHeartbeatTimestamps(idle_id, 0, 40);

			// Offline: last seen 10 minutes ago (beyond 2 min threshold)
			await setHeartbeatTimestamps(offline_id, 10, 10);

			const statuses = await repository.getCharacterActivityStatuses(30, 2);

			expect(statuses.get(online_id)).toBe(ACTIVITY_STATUS_ONLINE);
			expect(statuses.get(idle_id)).toBe(ACTIVITY_STATUS_IDLE);
			expect(statuses.has(offline_id)).toBe(false);
		});

		it('should respect different threshold values', async () => {
			const character_id = await createTestCharacter();

			// Set last_seen_at to now, last_active_at to 10 minutes ago
			await setHeartbeatTimestamps(character_id, 0, 10);

			// With 5 min idle threshold -> should be IDLE (10 > 5)
			const statuses_strict = await repository.getCharacterActivityStatuses(5, 2);
			expect(statuses_strict.get(character_id)).toBe(ACTIVITY_STATUS_IDLE);

			// With 15 min idle threshold -> should be ONLINE (10 <= 15)
			const statuses_loose = await repository.getCharacterActivityStatuses(15, 2);
			expect(statuses_loose.get(character_id)).toBe(ACTIVITY_STATUS_ONLINE);
		});
	});
});
