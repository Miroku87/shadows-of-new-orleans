import { describe, it, expect, beforeEach, vi } from 'vitest';
import { systemSSEStore } from '$lib/server/system/sse_store';
import { SYSTEM_SSE_EVENT } from '$lib/types/system_sse';

/**
 * Tests for System SSE Store
 * Tests connection management, broadcasting, and cleanup
 */
describe('System SSE Store', () => {
	beforeEach(() => {
		systemSSEStore.clearAll();
	});

	/**
	 * Creates a mock WritableStreamDefaultWriter
	 */
	const createMockWriter = () => ({
		write: vi.fn().mockResolvedValue(undefined),
		close: vi.fn()
	}) as unknown as WritableStreamDefaultWriter;

	describe('addConnection', () => {
		it('should register a new SSE connection and return a connection ID', () => {
			const writer = createMockWriter();

			const connection_id = systemSSEStore.addConnection(100, writer);

			expect(connection_id).toBeDefined();
			expect(typeof connection_id).toBe('string');
		});

		it('should generate unique connection IDs', () => {
			const writer = createMockWriter();

			const id1 = systemSSEStore.addConnection(100, writer);
			const id2 = systemSSEStore.addConnection(101, writer);

			expect(id1).not.toBe(id2);
		});

		it('should increment the connection count', () => {
			const writer = createMockWriter();

			expect(systemSSEStore.count()).toBe(0);

			systemSSEStore.addConnection(100, writer);
			expect(systemSSEStore.count()).toBe(1);

			systemSSEStore.addConnection(101, writer);
			expect(systemSSEStore.count()).toBe(2);
		});

		it('should allow multiple connections for the same character', () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			const id1 = systemSSEStore.addConnection(100, writer1);
			const id2 = systemSSEStore.addConnection(100, writer2);

			expect(id1).not.toBe(id2);
			expect(systemSSEStore.count()).toBe(2);
		});
	});

	describe('markConnectionAsClosed', () => {
		it('should mark connection as closed and call writer.close', () => {
			const writer = createMockWriter();
			const connection_id = systemSSEStore.addConnection(100, writer);

			const result = systemSSEStore.markConnectionAsClosed(connection_id);

			expect(result).toBe(true);
			expect(writer.close).toHaveBeenCalled();
		});

		it('should return false for non-existent connection', () => {
			const result = systemSSEStore.markConnectionAsClosed('non-existent');

			expect(result).toBe(false);
		});

		it('should not throw if writer is already closed', () => {
			const writer = {
				write: vi.fn(),
				close: vi.fn(() => { throw new Error('Already closed'); })
			} as unknown as WritableStreamDefaultWriter;

			const connection_id = systemSSEStore.addConnection(100, writer);

			expect(() => systemSSEStore.markConnectionAsClosed(connection_id)).not.toThrow();
		});
	});

	describe('removeConnection', () => {
		it('should remove an existing connection', () => {
			const writer = createMockWriter();
			const connection_id = systemSSEStore.addConnection(100, writer);

			const result = systemSSEStore.removeConnection(connection_id);

			expect(result).toBe(true);
			expect(systemSSEStore.count()).toBe(0);
		});

		it('should return false for non-existent connection', () => {
			const result = systemSSEStore.removeConnection('non-existent');

			expect(result).toBe(false);
		});

		it('should call writer.close when removing', () => {
			const writer = createMockWriter();
			const connection_id = systemSSEStore.addConnection(100, writer);

			systemSSEStore.removeConnection(connection_id);

			expect(writer.close).toHaveBeenCalled();
		});
	});

	describe('broadcastToAll', () => {
		it('should send event to all active connections', async () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			systemSSEStore.addConnection(100, writer1);
			systemSSEStore.addConnection(101, writer2);

			await systemSSEStore.broadcastToAll(SYSTEM_SSE_EVENT.FORCE_REFRESH, {});

			expect(writer1.write).toHaveBeenCalled();
			expect(writer2.write).toHaveBeenCalled();
		});

		it('should not send event to closed connections', async () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			const id1 = systemSSEStore.addConnection(100, writer1);
			systemSSEStore.addConnection(101, writer2);

			systemSSEStore.markConnectionAsClosed(id1);

			await systemSSEStore.broadcastToAll(SYSTEM_SSE_EVENT.FORCE_REFRESH, {});

			expect(writer1.write).not.toHaveBeenCalled();
			expect(writer2.write).toHaveBeenCalled();
		});

		it('should format event data correctly', async () => {
			const writer = createMockWriter();
			systemSSEStore.addConnection(100, writer);

			const data = { reason: 'test' };
			await systemSSEStore.broadcastToAll(SYSTEM_SSE_EVENT.FORCE_REFRESH, data);

			const written = (writer.write as ReturnType<typeof vi.fn>).mock.calls[0][0];
			const decoded = new TextDecoder().decode(written);

			expect(decoded).toContain('event: force_refresh');
			expect(decoded).toContain(JSON.stringify(data));
		});

		it('should remove connection on write error', async () => {
			const writer = {
				write: vi.fn().mockRejectedValue(new Error('Write failed')),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			systemSSEStore.addConnection(100, writer);

			await systemSSEStore.broadcastToAll(SYSTEM_SSE_EVENT.FORCE_REFRESH, {});

			expect(systemSSEStore.count()).toBe(0);
		});
	});

	describe('broadcastToCharacter', () => {
		it('should send event only to the specified character', async () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			systemSSEStore.addConnection(100, writer1);
			systemSSEStore.addConnection(101, writer2);

			await systemSSEStore.broadcastToCharacter(100, SYSTEM_SSE_EVENT.FORCE_REFRESH, {});

			expect(writer1.write).toHaveBeenCalled();
			expect(writer2.write).not.toHaveBeenCalled();
		});

		it('should send to all connections of the same character', async () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			systemSSEStore.addConnection(100, writer1);
			systemSSEStore.addConnection(100, writer2);

			await systemSSEStore.broadcastToCharacter(100, SYSTEM_SSE_EVENT.FORCE_REFRESH, {});

			expect(writer1.write).toHaveBeenCalled();
			expect(writer2.write).toHaveBeenCalled();
		});

		it('should not send to closed connections of the character', async () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			const id1 = systemSSEStore.addConnection(100, writer1);
			systemSSEStore.addConnection(100, writer2);

			systemSSEStore.markConnectionAsClosed(id1);

			await systemSSEStore.broadcastToCharacter(100, SYSTEM_SSE_EVENT.FORCE_REFRESH, {});

			expect(writer1.write).not.toHaveBeenCalled();
			expect(writer2.write).toHaveBeenCalled();
		});
	});

	describe('broadcastExcept', () => {
		it('should send to all connections except the excluded character', async () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();
			const writer3 = createMockWriter();

			systemSSEStore.addConnection(100, writer1);
			systemSSEStore.addConnection(101, writer2);
			systemSSEStore.addConnection(102, writer3);

			await systemSSEStore.broadcastExcept(101, SYSTEM_SSE_EVENT.FORCE_REFRESH, {});

			expect(writer1.write).toHaveBeenCalled();
			expect(writer2.write).not.toHaveBeenCalled();
			expect(writer3.write).toHaveBeenCalled();
		});

		it('should not send to closed connections', async () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			const id1 = systemSSEStore.addConnection(100, writer1);
			systemSSEStore.addConnection(102, writer2);

			systemSSEStore.markConnectionAsClosed(id1);

			await systemSSEStore.broadcastExcept(101, SYSTEM_SSE_EVENT.FORCE_REFRESH, {});

			expect(writer1.write).not.toHaveBeenCalled();
			expect(writer2.write).toHaveBeenCalled();
		});
	});

	describe('broadcastToCharacters', () => {
		it('should send to all connections matching the provided character IDs', async () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();
			const writer3 = createMockWriter();

			systemSSEStore.addConnection(100, writer1);
			systemSSEStore.addConnection(101, writer2);
			systemSSEStore.addConnection(102, writer3);

			await systemSSEStore.broadcastToCharacters(
				[100, 102],
				SYSTEM_SSE_EVENT.FORCE_REFRESH,
				{}
			);

			expect(writer1.write).toHaveBeenCalled();
			expect(writer2.write).not.toHaveBeenCalled();
			expect(writer3.write).toHaveBeenCalled();
		});

		it('should not send to closed connections', async () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			const id1 = systemSSEStore.addConnection(100, writer1);
			systemSSEStore.addConnection(101, writer2);

			systemSSEStore.markConnectionAsClosed(id1);

			await systemSSEStore.broadcastToCharacters(
				[100, 101],
				SYSTEM_SSE_EVENT.FORCE_REFRESH,
				{}
			);

			expect(writer1.write).not.toHaveBeenCalled();
			expect(writer2.write).toHaveBeenCalled();
		});

		it('should remove connection on write error', async () => {
			const writer = {
				write: vi.fn().mockRejectedValue(new Error('Write failed')),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			systemSSEStore.addConnection(100, writer);

			await systemSSEStore.broadcastToCharacters(
				[100],
				SYSTEM_SSE_EVENT.FORCE_REFRESH,
				{}
			);

			expect(systemSSEStore.count()).toBe(0);
		});
	});

	describe('clearAll', () => {
		it('should remove all connections', () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			systemSSEStore.addConnection(100, writer1);
			systemSSEStore.addConnection(101, writer2);

			systemSSEStore.clearAll();

			expect(systemSSEStore.count()).toBe(0);
		});

		it('should close all writers when clearing', () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			systemSSEStore.addConnection(100, writer1);
			systemSSEStore.addConnection(101, writer2);

			systemSSEStore.clearAll();

			expect(writer1.close).toHaveBeenCalled();
			expect(writer2.close).toHaveBeenCalled();
		});
	});

	describe('getConnectedCharacterIds', () => {
		it('should return unique character IDs for active connections', () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();
			const writer3 = createMockWriter();

			systemSSEStore.addConnection(100, writer1);
			systemSSEStore.addConnection(100, writer2); // same character, different connection
			systemSSEStore.addConnection(101, writer3);

			const ids = systemSSEStore.getConnectedCharacterIds();

			expect(ids).toHaveLength(2);
			expect(ids).toContain(100);
			expect(ids).toContain(101);
		});

		it('should exclude closed connections', () => {
			const writer1 = createMockWriter();
			const writer2 = createMockWriter();

			const id1 = systemSSEStore.addConnection(100, writer1);
			systemSSEStore.addConnection(101, writer2);

			systemSSEStore.markConnectionAsClosed(id1);

			const ids = systemSSEStore.getConnectedCharacterIds();

			expect(ids).toHaveLength(1);
			expect(ids).toContain(101);
			expect(ids).not.toContain(100);
		});

		it('should return empty array when no connections exist', () => {
			const ids = systemSSEStore.getConnectedCharacterIds();

			expect(ids).toHaveLength(0);
		});
	});

	describe('count', () => {
		it('should return 0 for empty store', () => {
			expect(systemSSEStore.count()).toBe(0);
		});

		it('should return correct count after adding connections', () => {
			const writer = createMockWriter();
			systemSSEStore.addConnection(100, writer);
			systemSSEStore.addConnection(101, writer);

			expect(systemSSEStore.count()).toBe(2);
		});

		it('should include closed connections in count', () => {
			const writer = createMockWriter();
			const id = systemSSEStore.addConnection(100, writer);
			systemSSEStore.markConnectionAsClosed(id);

			// markConnectionAsClosed does not remove, so count includes it
			expect(systemSSEStore.count()).toBe(1);
		});

		it('should decrease after removeConnection', () => {
			const writer = createMockWriter();
			const id = systemSSEStore.addConnection(100, writer);

			systemSSEStore.removeConnection(id);

			expect(systemSSEStore.count()).toBe(0);
		});
	});
});
