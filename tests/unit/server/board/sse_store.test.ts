import { describe, it, expect, beforeEach, vi } from 'vitest';
import { boardSSEStore } from '$lib/server/board/sse_store';
import { BOARD_SSE_EVENT } from '$lib/types/board';

/**
 * Creates a mock WritableStreamDefaultWriter for testing
 */
const createMockWriter = (options?: { writeFails?: boolean; closeFails?: boolean }) => {
	return {
		write: options?.writeFails
			? vi.fn().mockRejectedValue(new Error('Write failed'))
			: vi.fn().mockResolvedValue(undefined),
		close: options?.closeFails
			? vi.fn(() => { throw new Error('Already closed'); })
			: vi.fn()
	} as unknown as WritableStreamDefaultWriter;
};

describe('Board SSE Store', () => {
	beforeEach(() => {
		boardSSEStore.clearAll();
	});

	describe('addConnection', () => {
		it('should register a new SSE connection', () => {
			const writer = createMockWriter();
			const connection_id = boardSSEStore.addConnection(100, writer);

			expect(connection_id).toBeDefined();
			expect(typeof connection_id).toBe('string');
		});

		it('should generate unique connection IDs', () => {
			const writer = createMockWriter();
			const id1 = boardSSEStore.addConnection(100, writer);
			const id2 = boardSSEStore.addConnection(101, writer);

			expect(id1).not.toBe(id2);
		});

		it('should store connection with correct character_id', () => {
			const writer = createMockWriter();
			const connection_id = boardSSEStore.addConnection(42, writer);

			const connection = boardSSEStore.getConnection(connection_id);
			expect(connection).toBeDefined();
			expect(connection?.character_id).toBe(42);
			expect(connection?.is_closed).toBe(false);
		});
	});

	describe('markConnectionAsClosed', () => {
		it('should mark connection as closed without removing it', () => {
			const writer = createMockWriter();
			const connection_id = boardSSEStore.addConnection(100, writer);

			const marked = boardSSEStore.markConnectionAsClosed(connection_id);

			expect(marked).toBe(true);
			expect(writer.close).toHaveBeenCalled();

			const connection = boardSSEStore.getConnection(connection_id);
			expect(connection).toBeDefined();
			expect(connection?.is_closed).toBe(true);
		});

		it('should return false for non-existent connection', () => {
			const marked = boardSSEStore.markConnectionAsClosed('non-existent-id');
			expect(marked).toBe(false);
		});

		it('should not throw if writer is already closed', () => {
			const writer = createMockWriter({ closeFails: true });
			const connection_id = boardSSEStore.addConnection(100, writer);

			expect(() => boardSSEStore.markConnectionAsClosed(connection_id)).not.toThrow();
		});
	});

	describe('removeConnection', () => {
		it('should remove an existing connection', () => {
			const writer = createMockWriter();
			const connection_id = boardSSEStore.addConnection(100, writer);

			const removed = boardSSEStore.removeConnection(connection_id);

			expect(removed).toBe(true);
			expect(boardSSEStore.getConnection(connection_id)).toBeUndefined();
		});

		it('should return false for non-existent connection', () => {
			const removed = boardSSEStore.removeConnection('non-existent-id');
			expect(removed).toBe(false);
		});

		it('should close the writer before removing', () => {
			const writer = createMockWriter();
			const connection_id = boardSSEStore.addConnection(100, writer);

			boardSSEStore.removeConnection(connection_id);

			expect(writer.close).toHaveBeenCalled();
		});
	});

	describe('broadcastToCharacter', () => {
		it('should send event to all connections of a specific character', async () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			boardSSEStore.addConnection(100, writer1);
			boardSSEStore.addConnection(100, writer2);

			await boardSSEStore.broadcastToCharacter(100, BOARD_SSE_EVENT.NEW_MESSAGE, { thread_id: 1 });

			expect(writer1.write).toHaveBeenCalled();
			expect(writer2.write).toHaveBeenCalled();
		});

		it('should not send event to other characters', async () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			boardSSEStore.addConnection(100, writer1);
			boardSSEStore.addConnection(200, writer2);

			await boardSSEStore.broadcastToCharacter(100, BOARD_SSE_EVENT.NEW_MESSAGE, { thread_id: 1 });

			expect(writer1.write).toHaveBeenCalled();
			expect(writer2.write).not.toHaveBeenCalled();
		});

		it('should not send event to closed connections', async () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			const id1 = boardSSEStore.addConnection(100, writer1);
			boardSSEStore.addConnection(100, writer2);

			boardSSEStore.markConnectionAsClosed(id1);

			await boardSSEStore.broadcastToCharacter(100, BOARD_SSE_EVENT.NEW_MESSAGE, { thread_id: 1 });

			expect(writer1.write).not.toHaveBeenCalled();
			expect(writer2.write).toHaveBeenCalled();
		});

		it('should remove connection on write error', async () => {
			const writer = createMockWriter({ writeFails: true });
			const connection_id = boardSSEStore.addConnection(100, writer);

			await boardSSEStore.broadcastToCharacter(100, BOARD_SSE_EVENT.NEW_MESSAGE, { thread_id: 1 });

			expect(boardSSEStore.getConnection(connection_id)).toBeUndefined();
		});

		it('should encode SSE event data correctly', async () => {
			const writer = createMockWriter();
			boardSSEStore.addConnection(100, writer);

			const data = { thread_id: 5, message_preview: 'Hello' };
			await boardSSEStore.broadcastToCharacter(100, BOARD_SSE_EVENT.NEW_MESSAGE, data);

			const write_call = (writer.write as ReturnType<typeof vi.fn>).mock.calls[0][0];
			const decoded = new TextDecoder().decode(write_call);
			expect(decoded).toBe(`event: new_message\ndata: ${JSON.stringify(data)}\n\n`);
		});
	});

	describe('broadcastToCharacters', () => {
		it('should send event to specified character IDs', async () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();
			const writer3 = createMockWriter();

			boardSSEStore.addConnection(100, writer1);
			boardSSEStore.addConnection(200, writer2);
			boardSSEStore.addConnection(300, writer3);

			await boardSSEStore.broadcastToCharacters(
				[100, 300],
				BOARD_SSE_EVENT.NEW_MESSAGE,
				{ thread_id: 1 }
			);

			expect(writer1.write).toHaveBeenCalled();
			expect(writer2.write).not.toHaveBeenCalled();
			expect(writer3.write).toHaveBeenCalled();
		});

		it('should not send to closed connections', async () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			const id1 = boardSSEStore.addConnection(100, writer1);
			boardSSEStore.addConnection(200, writer2);

			boardSSEStore.markConnectionAsClosed(id1);

			await boardSSEStore.broadcastToCharacters(
				[100, 200],
				BOARD_SSE_EVENT.UNREAD_COUNT_UPDATE,
				{ total_unread: 3 }
			);

			expect(writer1.write).not.toHaveBeenCalled();
			expect(writer2.write).toHaveBeenCalled();
		});

		it('should remove connection on write error', async () => {
			const writer = createMockWriter({ writeFails: true });
			const connection_id = boardSSEStore.addConnection(100, writer);

			await boardSSEStore.broadcastToCharacters(
				[100],
				BOARD_SSE_EVENT.NEW_MESSAGE,
				{ thread_id: 1 }
			);

			expect(boardSSEStore.getConnection(connection_id)).toBeUndefined();
		});

		it('should handle empty character_ids array gracefully', async () => {
			const writer = createMockWriter();
			boardSSEStore.addConnection(100, writer);

			await boardSSEStore.broadcastToCharacters(
				[],
				BOARD_SSE_EVENT.NEW_MESSAGE,
				{ thread_id: 1 }
			);

			expect(writer.write).not.toHaveBeenCalled();
		});
	});

	describe('hasConnection', () => {
		it('should return true for a character with active connection', () => {
			const writer = createMockWriter();
			boardSSEStore.addConnection(100, writer);

			expect(boardSSEStore.hasConnection(100)).toBe(true);
		});

		it('should return false for a character without connection', () => {
			expect(boardSSEStore.hasConnection(999)).toBe(false);
		});

		it('should return false for a character with only closed connections', () => {
			const writer = createMockWriter();
			const id = boardSSEStore.addConnection(100, writer);
			boardSSEStore.markConnectionAsClosed(id);

			expect(boardSSEStore.hasConnection(100)).toBe(false);
		});
	});

	describe('getConnectionId', () => {
		it('should return connection ID for active character', () => {
			const writer = createMockWriter();
			const id = boardSSEStore.addConnection(100, writer);

			expect(boardSSEStore.getConnectionId(100)).toBe(id);
		});

		it('should return null for character without connection', () => {
			expect(boardSSEStore.getConnectionId(999)).toBeNull();
		});

		it('should return null for character with only closed connections', () => {
			const writer = createMockWriter();
			const id = boardSSEStore.addConnection(100, writer);
			boardSSEStore.markConnectionAsClosed(id);

			expect(boardSSEStore.getConnectionId(100)).toBeNull();
		});
	});

	describe('removeByCharacter', () => {
		it('should remove connection for a character', () => {
			const writer = createMockWriter();
			boardSSEStore.addConnection(100, writer);

			const removed = boardSSEStore.removeByCharacter(100);

			expect(removed).toBe(true);
			expect(boardSSEStore.hasConnection(100)).toBe(false);
		});

		it('should return false for character without connection', () => {
			const removed = boardSSEStore.removeByCharacter(999);
			expect(removed).toBe(false);
		});
	});

	describe('count', () => {
		it('should return 0 when empty', () => {
			expect(boardSSEStore.count()).toBe(0);
		});

		it('should return the number of connections', () => {
			const writer = createMockWriter();
			boardSSEStore.addConnection(100, writer);
			boardSSEStore.addConnection(200, writer);

			expect(boardSSEStore.count()).toBe(2);
		});

		it('should decrease after removal', () => {
			const writer = createMockWriter();
			const id = boardSSEStore.addConnection(100, writer);
			boardSSEStore.addConnection(200, writer);

			boardSSEStore.removeConnection(id);

			expect(boardSSEStore.count()).toBe(1);
		});
	});

	describe('getCharacterConnections', () => {
		it('should return all connections for a character', () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			boardSSEStore.addConnection(100, writer1);
			boardSSEStore.addConnection(100, writer2);
			boardSSEStore.addConnection(200, createMockWriter());

			const connections = boardSSEStore.getCharacterConnections(100);

			expect(connections).toHaveLength(2);
			expect(connections.every(c => c.character_id === 100)).toBe(true);
		});

		it('should return empty array for character without connections', () => {
			const connections = boardSSEStore.getCharacterConnections(999);
			expect(connections).toHaveLength(0);
		});

		it('should include closed connections', () => {
			const writer = createMockWriter();
			const id = boardSSEStore.addConnection(100, writer);
			boardSSEStore.markConnectionAsClosed(id);

			const connections = boardSSEStore.getCharacterConnections(100);
			expect(connections).toHaveLength(1);
			expect(connections[0].is_closed).toBe(true);
		});
	});

	describe('clearAll', () => {
		it('should remove all connections', () => {
			const writer = createMockWriter();
			boardSSEStore.addConnection(100, writer);
			boardSSEStore.addConnection(200, writer);
			boardSSEStore.addConnection(300, writer);

			boardSSEStore.clearAll();

			expect(boardSSEStore.count()).toBe(0);
		});

		it('should close all writers', () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			boardSSEStore.addConnection(100, writer1);
			boardSSEStore.addConnection(200, writer2);

			boardSSEStore.clearAll();

			expect(writer1.close).toHaveBeenCalled();
			expect(writer2.close).toHaveBeenCalled();
		});
	});

	describe('getAllConnections', () => {
		it('should return a copy of connections map', () => {
			const writer = createMockWriter();
			boardSSEStore.addConnection(100, writer);

			const connections = boardSSEStore.getAllConnections();

			expect(connections.size).toBe(1);

			// Verify it's a copy (modifying returned map doesn't affect store)
			connections.clear();
			expect(boardSSEStore.count()).toBe(1);
		});
	});
});
