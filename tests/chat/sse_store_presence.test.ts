// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-29
//

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { sseStore } from '$lib/server/chat/sse_store';
import { SSE_EVENT } from '$lib/types/sse';

// Mock writer for testing
const createMockWriter = () => ({
	write: async (data: Uint8Array) => {
		// Mock implementation
	},
	close: () => {
		// Mock implementation
	}
} as WritableStreamDefaultWriter);

describe('SSE Store - Presence Management', () => {
	beforeEach(() => {
		sseStore.clearAll();
	});

	afterEach(() => {
		sseStore.clearAll();
	});

	describe('getActivePresenceByLocation', () => {
		it('should return only active (non-closed) connections', () => {
			const location_id = 1;

			// Add active connection
			const conn_id_1 = sseStore.addConnection({
				location_id,
				character_id: 100,
				writer: createMockWriter(),
				connected_at: new Date()
			});

			// Add another active connection
			const conn_id_2 = sseStore.addConnection({
				location_id,
				character_id: 101,
				writer: createMockWriter(),
				connected_at: new Date()
			});

			// Get active presence
			const active = sseStore.getActivePresenceByLocation(location_id);
			expect(active.length).toBe(2);
			expect(active.map(p => p.character_id).sort()).toEqual([100, 101]);

			// Close one connection
			sseStore.markConnectionAsClosed(conn_id_1);

			// Active presence should only include non-closed
			const active_after = sseStore.getActivePresenceByLocation(location_id);
			expect(active_after.length).toBe(1);
			expect(active_after[0].character_id).toBe(101);
		});

		it('should exclude closed connections', () => {
			const location_id = 1;

			const conn_id = sseStore.addConnection({
				location_id,
				character_id: 100,
				writer: createMockWriter(),
				connected_at: new Date()
			});

			// Connection should be active
			let active = sseStore.getActivePresenceByLocation(location_id);
			expect(active.length).toBe(1);

			// Mark as closed
			sseStore.markConnectionAsClosed(conn_id);

			// Connection should not be in active list
			active = sseStore.getActivePresenceByLocation(location_id);
			expect(active.length).toBe(0);
		});

		it('should return correct metadata for active connections', () => {
			const location_id = 1;
			const character_id = 100;
			const connected_at = new Date();

			const conn_id = sseStore.addConnection({
				location_id,
				character_id,
				writer: createMockWriter(),
				connected_at
			});

			const active = sseStore.getActivePresenceByLocation(location_id);
			expect(active.length).toBe(1);

			const presence = active[0];
			expect(presence.character_id).toBe(character_id);
			expect(presence.connection_id).toBe(conn_id);
			expect(presence.connected_at).toEqual(connected_at);
		});

		it('should handle multiple locations separately', () => {
			// Add connections to different locations
			const conn_loc1 = sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: createMockWriter(),
				connected_at: new Date()
			});

			const conn_loc2 = sseStore.addConnection({
				location_id: 2,
				character_id: 100,
				writer: createMockWriter(),
				connected_at: new Date()
			});

			// Each location should have its own active presence
			const active_loc1 = sseStore.getActivePresenceByLocation(1);
			const active_loc2 = sseStore.getActivePresenceByLocation(2);

			expect(active_loc1.length).toBe(1);
			expect(active_loc2.length).toBe(1);
			expect(active_loc1[0].connection_id).toBe(conn_loc1);
			expect(active_loc2[0].connection_id).toBe(conn_loc2);
		});
	});

	describe('broadcastWithSequence', () => {
		it('should add sequence number to broadcast data', async () => {
			const location_id = 1;
			const broadcast_data: Record<string, unknown>[] = [];

			// Mock broadcast to capture data
			const original_broadcast = sseStore.broadcast;
			(sseStore as any).broadcast = async (
				_location_id: number,
				_event_type: string,
				data: Record<string, unknown>
			) => {
				broadcast_data.push(data);
			};

			const conn_id = sseStore.addConnection({
				location_id,
				character_id: 100,
				writer: createMockWriter(),
				connected_at: new Date()
			});

			// Broadcast with sequence
			await sseStore.broadcastWithSequence(
				location_id,
				SSE_EVENT.CHARACTER_JOINED,
				{ character_id: 100 },
				conn_id
			);

			// Verify sequence was added
			expect(broadcast_data.length).toBe(1);
			const broadcast_event = broadcast_data[0];
			expect(broadcast_event.connection_id).toBe(conn_id);
			expect(broadcast_event.sequence).toBe(1);
			expect(broadcast_event.timestamp).toBeDefined();
			expect(broadcast_event.connected_at).toBeDefined();

			// Restore original broadcast
			(sseStore as any).broadcast = original_broadcast;
		});

		it('should increment sequence numbers for same connection', async () => {
			const location_id = 1;
			const broadcast_data: Record<string, unknown>[] = [];

			// Mock broadcast
			const original_broadcast = sseStore.broadcast;
			(sseStore as any).broadcast = async (
				_location_id: number,
				_event_type: string,
				data: Record<string, unknown>
			) => {
				broadcast_data.push(data);
			};

			const conn_id = sseStore.addConnection({
				location_id,
				character_id: 100,
				writer: createMockWriter(),
				connected_at: new Date()
			});

			// Send multiple broadcasts
			await sseStore.broadcastWithSequence(
				location_id,
				SSE_EVENT.CHARACTER_JOINED,
				{ character_id: 100 },
				conn_id
			);

			await sseStore.broadcastWithSequence(
				location_id,
				SSE_EVENT.CHARACTER_LEFT,
				{ character_id: 100 },
				conn_id
			);

			// Verify sequence increments
			expect(broadcast_data[0].sequence).toBe(1);
			expect(broadcast_data[1].sequence).toBe(2);

			// Restore
			(sseStore as any).broadcast = original_broadcast;
		});
	});

	describe('Connection lifecycle', () => {
		it('should track connected_at timestamp', () => {
			const location_id = 1;
			const connected_at = new Date('2025-01-29T12:00:00Z');

			const conn_id = sseStore.addConnection({
				location_id,
				character_id: 100,
				writer: createMockWriter(),
				connected_at
			});

			const conn = sseStore.getConnection(conn_id);
			expect(conn?.connected_at).toEqual(connected_at);

			const active = sseStore.getActivePresenceByLocation(location_id);
			expect(active[0].connected_at).toEqual(connected_at);
		});

		it('should initialize connection_sequence to 0', () => {
			const conn_id = sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: createMockWriter(),
				connected_at: new Date()
			});

			const conn = sseStore.getConnection(conn_id);
			expect(conn?.connection_sequence).toBe(0);
		});
	});
});
