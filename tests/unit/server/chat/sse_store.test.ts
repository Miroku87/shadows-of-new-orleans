// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { sseStore, type SSEConnection } from '$lib/server/chat/sse_store';
import { SSE_EVENT } from '$lib/types/sse';

describe('SSE Store', () => {
	beforeEach(() => {
		// Clear all connections before each test
		sseStore.clearAll();
	});

	describe('addConnection', () => {
		it('should register a new SSE connection', () => {
			const mock_writer = {
				write: vi.fn(),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const connection_id = sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: mock_writer
			});

			expect(connection_id).toBeDefined();
			expect(typeof connection_id).toBe('string');
		});

		it('should generate unique connection IDs', () => {
			const mock_writer = {
				write: vi.fn(),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const id1 = sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: mock_writer
			});

			const id2 = sseStore.addConnection({
				location_id: 1,
				character_id: 101,
				writer: mock_writer
			});

			expect(id1).not.toBe(id2);
		});
	});

	describe('markConnectionAsClosed', () => {
		it('should mark connection as closed without removing it', () => {
			const mock_writer = {
				write: vi.fn(),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const connection_id = sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: mock_writer
			});

			const marked = sseStore.markConnectionAsClosed(connection_id);

			expect(marked).toBe(true);
			expect(mock_writer.close).toHaveBeenCalled();

			// Connection should still exist in the store
			const connection = sseStore.getConnection(connection_id);
			expect(connection).toBeDefined();
			expect(connection?.is_closed).toBe(true);
		});

		it('should return false when marking non-existent connection', () => {
			const marked = sseStore.markConnectionAsClosed('non-existent-id');

			expect(marked).toBe(false);
		});

		it('should not throw if writer is already closed', () => {
			const mock_writer = {
				write: vi.fn(),
				close: vi.fn(() => {
					throw new Error('Already closed');
				})
			} as unknown as WritableStreamDefaultWriter;

			const connection_id = sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: mock_writer
			});

			// Should not throw
			expect(() => sseStore.markConnectionAsClosed(connection_id)).not.toThrow();
		});
	});

	describe('removeConnection', () => {
		it('should remove an existing connection', () => {
			const mock_writer = {
				write: vi.fn(),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const connection_id = sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: mock_writer
			});

			const removed = sseStore.removeConnection(connection_id);

			expect(removed).toBe(true);
			expect(sseStore.getConnection(connection_id)).toBeUndefined();
		});

		it('should return false when removing non-existent connection', () => {
			const removed = sseStore.removeConnection('non-existent-id');

			expect(removed).toBe(false);
		});

		it('should mark connection as closed before removing', () => {
			const mock_writer = {
				write: vi.fn(),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const connection_id = sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: mock_writer
			});

			sseStore.removeConnection(connection_id);

			expect(mock_writer.close).toHaveBeenCalled();
		});
	});

	describe('broadcast', () => {
		it('should send event to all connections in a location', async () => {
			const mock_writer1 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const mock_writer2 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: mock_writer1
			});

			sseStore.addConnection({
				location_id: 1,
				character_id: 101,
				writer: mock_writer2
			});

			await sseStore.broadcast(1, 'new_message', { content: 'Test message' });

			expect(mock_writer1.write).toHaveBeenCalled();
			expect(mock_writer2.write).toHaveBeenCalled();
		});

		it('should not send event to connections in different locations', async () => {
			const mock_writer1 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const mock_writer2 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: mock_writer1
			});

			sseStore.addConnection({
				location_id: 2,
				character_id: 101,
				writer: mock_writer2
			});

			await sseStore.broadcast(1, 'new_message', { content: 'Test message' });

			expect(mock_writer1.write).toHaveBeenCalled();
			expect(mock_writer2.write).not.toHaveBeenCalled();
		});

		it('should not send event to closed connections', async () => {
			const mock_writer1 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const mock_writer2 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const connection_id1 = sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: mock_writer1
			});

			sseStore.addConnection({
				location_id: 1,
				character_id: 101,
				writer: mock_writer2
			});

			// Mark first connection as closed
			sseStore.markConnectionAsClosed(connection_id1);

			await sseStore.broadcast(1, 'new_message', { content: 'Test message' });

			expect(mock_writer1.write).not.toHaveBeenCalled();
			expect(mock_writer2.write).toHaveBeenCalled();
		});

		it('should remove connection on write error', async () => {
			const mock_writer = {
				write: vi.fn().mockRejectedValue(new Error('Write failed')),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const connection_id = sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: mock_writer
			});

			await sseStore.broadcast(1, 'new_message', { content: 'Test message' });

			// Connection should be removed after write error
			expect(sseStore.getConnection(connection_id)).toBeUndefined();
		});
	});

	describe('broadcastToCharacters', () => {
		it('should send event only to specified character IDs', async () => {
			const mock_writer1 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const mock_writer2 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const mock_writer3 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: mock_writer1
			});

			sseStore.addConnection({
				location_id: 1,
				character_id: 101,
				writer: mock_writer2
			});

			sseStore.addConnection({
				location_id: 1,
				character_id: 102,
				writer: mock_writer3
			});

			await sseStore.broadcastToCharacters(1, [100, 102], SSE_EVENT.NEW_MESSAGE, {
				content: 'Secret'
			});

			expect(mock_writer1.write).toHaveBeenCalled();
			expect(mock_writer2.write).not.toHaveBeenCalled();
			expect(mock_writer3.write).toHaveBeenCalled();
		});

		it('should not send to characters in different locations', async () => {
			const mock_writer1 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const mock_writer2 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: mock_writer1
			});

			sseStore.addConnection({
				location_id: 2,
				character_id: 100,
				writer: mock_writer2
			});

			await sseStore.broadcastToCharacters(1, [100], SSE_EVENT.NEW_MESSAGE, {
				content: 'Secret'
			});

			expect(mock_writer1.write).toHaveBeenCalled();
			expect(mock_writer2.write).not.toHaveBeenCalled();
		});

		it('should not send event to closed connections', async () => {
			const mock_writer1 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const mock_writer2 = {
				write: vi.fn().mockResolvedValue(undefined),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const connection_id1 = sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: mock_writer1
			});

			sseStore.addConnection({
				location_id: 1,
				character_id: 101,
				writer: mock_writer2
			});

			// Mark first connection as closed
			sseStore.markConnectionAsClosed(connection_id1);

			await sseStore.broadcastToCharacters(1, [100, 101], SSE_EVENT.NEW_MESSAGE, {
				content: 'Secret'
			});

			expect(mock_writer1.write).not.toHaveBeenCalled();
			expect(mock_writer2.write).toHaveBeenCalled();
		});

		it('should remove connection on write error', async () => {
			const mock_writer = {
				write: vi.fn().mockRejectedValue(new Error('Write failed')),
				close: vi.fn()
			} as unknown as WritableStreamDefaultWriter;

			const connection_id = sseStore.addConnection({
				location_id: 1,
				character_id: 100,
				writer: mock_writer
			});

			await sseStore.broadcastToCharacters(1, [100], SSE_EVENT.NEW_MESSAGE, {
				content: 'Secret'
			});

			// Connection should be removed after write error
			expect(sseStore.getConnection(connection_id)).toBeUndefined();
		});
	});
});
