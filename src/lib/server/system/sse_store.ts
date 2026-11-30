/**
 * SSE Store for system-wide events - manages Server-Sent Events connections
 * Used for admin actions like force logout, login lock enforcement, etc.
 */

import { randomUUID } from 'crypto';
import type { SystemSSEEventType } from '$lib/types/system_sse';

export interface SystemSSEConnection {
	character_id: number;
	writer: WritableStreamDefaultWriter;
	is_closed: boolean;
	connection_id: string;
	connected_at: Date;
}

/**
 * System SSE Store - manages SSE connections for system-wide events
 * Pattern: One connection per authenticated user, events can be broadcast globally
 */
class SystemSSEStore {
	private connections: Map<string, SystemSSEConnection> = new Map();

	/**
	 * Add a new SSE connection for a character
	 */
	addConnection = (character_id: number, writer: WritableStreamDefaultWriter): string => {
		const connection_id = randomUUID();
		this.connections.set(connection_id, {
			character_id,
			writer,
			connection_id,
			is_closed: false,
			connected_at: new Date()
		});
		return connection_id;
	};

	/**
	 * Mark connection as closed without removing it
	 */
	markConnectionAsClosed = (connection_id: string): boolean => {
		const connection = this.connections.get(connection_id);
		if (!connection) {
			return false;
		}

		connection.is_closed = true;

		try {
			connection.writer.close();
		} catch {
			// Already closed
		}

		return true;
	};

	/**
	 * Remove an SSE connection
	 */
	removeConnection = (connection_id: string): boolean => {
		const connection = this.connections.get(connection_id);
		if (!connection) {
			return false;
		}

		this.markConnectionAsClosed(connection_id);
		this.connections.delete(connection_id);
		return true;
	};

	/**
	 * Broadcast an event to all active connections
	 */
	broadcastToAll = async (
		event_type: SystemSSEEventType,
		data: Record<string, unknown>
	): Promise<void> => {
		const encoder = new TextEncoder();
		const event_data = `event: ${event_type}\ndata: ${JSON.stringify(data)}\n\n`;
		const encoded_data = encoder.encode(event_data);

		const broadcast_promises: Promise<void>[] = [];

		for (const [connection_id, connection] of this.connections.entries()) {
			if (!connection.is_closed) {
				const promise = connection.writer
					.write(encoded_data)
					.catch((error: Error) => {
						console.error(`Error writing to system SSE connection ${connection_id}:`, error);
						this.removeConnection(connection_id);
					});
				broadcast_promises.push(promise);
			}
		}

		await Promise.all(broadcast_promises);
	};

	/**
	 * Broadcast an event to a specific character
	 */
	broadcastToCharacter = async (
		character_id: number,
		event_type: SystemSSEEventType,
		data: Record<string, unknown>
	): Promise<void> => {
		const encoder = new TextEncoder();
		const event_data = `event: ${event_type}\ndata: ${JSON.stringify(data)}\n\n`;
		const encoded_data = encoder.encode(event_data);

		const broadcast_promises: Promise<void>[] = [];

		for (const [connection_id, connection] of this.connections.entries()) {
			if (connection.character_id === character_id && !connection.is_closed) {
				const promise = connection.writer
					.write(encoded_data)
					.catch((error: Error) => {
						console.error(`Error writing to system SSE connection ${connection_id}:`, error);
						this.removeConnection(connection_id);
					});
				broadcast_promises.push(promise);
			}
		}

		await Promise.all(broadcast_promises);
	};

	/**
	 * Broadcast an event to all connections except the specified character
	 */
	broadcastExcept = async (
		excluded_character_id: number,
		event_type: SystemSSEEventType,
		data: Record<string, unknown>
	): Promise<void> => {
		const encoder = new TextEncoder();
		const event_data = `event: ${event_type}\ndata: ${JSON.stringify(data)}\n\n`;
		const encoded_data = encoder.encode(event_data);

		const broadcast_promises: Promise<void>[] = [];

		for (const [connection_id, connection] of this.connections.entries()) {
			if (connection.character_id !== excluded_character_id && !connection.is_closed) {
				const promise = connection.writer
					.write(encoded_data)
					.catch((error: Error) => {
						console.error(`Error writing to system SSE connection ${connection_id}:`, error);
						this.removeConnection(connection_id);
					});
				broadcast_promises.push(promise);
			}
		}

		await Promise.all(broadcast_promises);
	};

	/**
	 * Broadcast to multiple specific characters
	 */
	broadcastToCharacters = async (
		character_ids: number[],
		event_type: SystemSSEEventType,
		data: Record<string, unknown>
	): Promise<void> => {
		const encoder = new TextEncoder();
		const event_data = `event: ${event_type}\ndata: ${JSON.stringify(data)}\n\n`;
		const encoded_data = encoder.encode(event_data);

		const character_id_set = new Set(character_ids);
		const broadcast_promises: Promise<void>[] = [];

		for (const [connection_id, connection] of this.connections.entries()) {
			if (character_id_set.has(connection.character_id) && !connection.is_closed) {
				const promise = connection.writer
					.write(encoded_data)
					.catch((error: Error) => {
						console.error(`Error writing to system SSE connection ${connection_id}:`, error);
						this.removeConnection(connection_id);
					});
				broadcast_promises.push(promise);
			}
		}

		await Promise.all(broadcast_promises);
	};

	/**
	 * Clear all connections
	 */
	clearAll = (): void => {
		for (const connection_id of this.connections.keys()) {
			this.removeConnection(connection_id);
		}
	};

	/**
	 * Get count of active connections
	 */
	count = (): number => {
		return this.connections.size;
	};

	/**
	 * Get all connected character IDs (non-closed only)
	 */
	getConnectedCharacterIds = (): number[] => {
		const ids = new Set<number>();
		for (const connection of this.connections.values()) {
			if (!connection.is_closed) {
				ids.add(connection.character_id);
			}
		}
		return Array.from(ids);
	};
}

// Singleton instance
export const systemSSEStore = new SystemSSEStore();
