// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-29
//

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { sseStore } from '$lib/server/chat/sse_store';
import { presenceStore } from '$lib/server/chat/presence_store';

// Mock writer for testing
const createMockWriter = () => ({
	write: async (data: Uint8Array) => {
		// Mock implementation
	},
	close: () => {
		// Mock implementation
	}
} as WritableStreamDefaultWriter);

describe('Presence Race Condition Fix', () => {
	beforeEach(() => {
		sseStore.clearAll();
		presenceStore.clear();
	});

	afterEach(() => {
		sseStore.clearAll();
		presenceStore.clear();
	});

	it('should handle rapid reconnection without character disappearing', () => {
		// Simulate old connection
		const old_conn_id = sseStore.addConnection({
			location_id: 1,
			character_id: 100,
			writer: createMockWriter(),
			connected_at: new Date()
		});

		// Verify character is present
		expect(sseStore.hasConnection(100, 1)).toBe(true);

		// Simulate new connection (refresh)
		const new_conn_id = sseStore.addConnection({
			location_id: 1,
			character_id: 100,
			writer: createMockWriter(),
			connected_at: new Date()
		});

		// Character should still be present (has new connection)
		expect(sseStore.hasConnection(100, 1)).toBe(true);

		// Close old connection
		sseStore.removeConnection(old_conn_id);

		// Character should still be present (has new connection)
		const still_present = sseStore.hasConnection(100, 1);
		expect(still_present).toBe(true);
	});

	it('should not broadcast CHARACTER_LEFT if character has multiple connections', () => {
		const location_id = 1;
		const character_id = 100;

		// Create first connection
		const conn1_id = sseStore.addConnection({
			location_id,
			character_id,
			writer: createMockWriter(),
			connected_at: new Date()
		});

		// Create second connection (multi-tab)
		const conn2_id = sseStore.addConnection({
			location_id,
			character_id,
			writer: createMockWriter(),
			connected_at: new Date()
		});

		// Character has 2 connections
		const conns = sseStore.getConnectionsByLocation(location_id);
		const character_conns = conns.filter(c => c.character_id === character_id);
		expect(character_conns.length).toBe(2);

		// Verify hasConnection still returns true
		expect(sseStore.hasConnection(character_id, location_id)).toBe(true);

		// Close first connection
		sseStore.removeConnection(conn1_id);

		// Character should still have active connection (conn2)
		expect(sseStore.hasConnection(character_id, location_id)).toBe(true);

		// Close second connection
		sseStore.removeConnection(conn2_id);

		// Now character should not have active connection
		expect(sseStore.hasConnection(character_id, location_id)).toBe(false);
	});

	it('should provide active presence list from SSE store (source of truth)', () => {
		const location_id = 1;

		// Add 3 characters with active connections
		const char1_id = sseStore.addConnection({
			location_id,
			character_id: 100,
			writer: createMockWriter(),
			connected_at: new Date()
		});

		const char2_id = sseStore.addConnection({
			location_id,
			character_id: 101,
			writer: createMockWriter(),
			connected_at: new Date()
		});

		const char3_id = sseStore.addConnection({
			location_id,
			character_id: 102,
			writer: createMockWriter(),
			connected_at: new Date()
		});

		// Get active presence
		const active = sseStore.getActivePresenceByLocation(location_id);

		expect(active.length).toBe(3);
		expect(active.map(p => p.character_id).sort()).toEqual([100, 101, 102]);

		// Close one connection
		sseStore.removeConnection(char1_id);

		// Active presence should now have 2 characters
		const active_after = sseStore.getActivePresenceByLocation(location_id);
		expect(active_after.length).toBe(2);
		expect(active_after.map(p => p.character_id).sort()).toEqual([101, 102]);
	});

	it('should track connection sequence numbers for event ordering', () => {
		const location_id = 1;
		const character_id = 100;
		const writer = createMockWriter();

		const conn_id = sseStore.addConnection({
			location_id,
			character_id,
			writer,
			connected_at: new Date()
		});

		// Get connection and verify it has sequence tracking
		const conn = sseStore.getConnection(conn_id);
		expect(conn).toBeDefined();
		expect(conn?.connection_sequence).toBe(0);
	});

	it('presenceStore should sync with SSE store', () => {
		const location_id = 1;
		const character_id = 100;
		const connected_at = new Date();

		const conn_id = sseStore.addConnection({
			location_id,
			character_id,
			writer: createMockWriter(),
			connected_at
		});

		// Sync presenceStore with SSE
		presenceStore.syncWithSSE(character_id, location_id, conn_id, connected_at);

		// Verify presenceStore has the connection info
		const presence_data = presenceStore.get(character_id, location_id);
		expect(presence_data).toBeDefined();
		expect(presence_data?.connection_id).toBe(conn_id);
		expect(presence_data?.connected_at).toEqual(connected_at);
		expect(presenceStore.hasConnection(character_id, location_id)).toBe(true);
	});

	it('presenceStore.disconnectCharacter should clear connection but keep record', () => {
		const location_id = 1;
		const character_id = 100;
		const connected_at = new Date();

		const conn_id = sseStore.addConnection({
			location_id,
			character_id,
			writer: createMockWriter(),
			connected_at
		});

		presenceStore.syncWithSSE(character_id, location_id, conn_id, connected_at);

		// Verify connected
		expect(presenceStore.hasConnection(character_id, location_id)).toBe(true);

		// Disconnect
		presenceStore.disconnectCharacter(character_id, location_id);

		// Verify connection cleared but record still exists
		expect(presenceStore.hasConnection(character_id, location_id)).toBe(false);
		const presence_data = presenceStore.get(character_id, location_id);
		expect(presence_data).toBeDefined();
		expect(presence_data?.connection_id).toBeNull();
		expect(presence_data?.connected_at).toBeNull();
	});

	it('should handle multiple characters in same location', () => {
		const location_id = 1;

		// Add connections for 3 characters
		sseStore.addConnection({
			location_id,
			character_id: 100,
			writer: createMockWriter(),
			connected_at: new Date()
		});

		sseStore.addConnection({
			location_id,
			character_id: 101,
			writer: createMockWriter(),
			connected_at: new Date()
		});

		sseStore.addConnection({
			location_id,
			character_id: 102,
			writer: createMockWriter(),
			connected_at: new Date()
		});

		// All should have active connections
		expect(sseStore.hasConnection(100, location_id)).toBe(true);
		expect(sseStore.hasConnection(101, location_id)).toBe(true);
		expect(sseStore.hasConnection(102, location_id)).toBe(true);

		// Get presence list
		const active = sseStore.getActivePresenceByLocation(location_id);
		expect(active.length).toBe(3);

		// Character 100 should be in list
		const char100 = active.find(p => p.character_id === 100);
		expect(char100).toBeDefined();
		expect(char100?.connection_id).toBeDefined();
		expect(char100?.connected_at).toBeDefined();
	});
});
