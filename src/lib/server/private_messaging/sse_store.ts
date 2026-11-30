/**
 * SSE Store for private messaging - manages Server-Sent Events connections
 * Stores active connections per character and provides methods to broadcast events
 */

import { randomUUID } from 'crypto';

export interface PrivateMessagingSSEConnection {
	character_id: number;
	writer: WritableStreamDefaultWriter;
	is_closed: boolean;
	connection_id: string;
	connected_at: Date;
}

/**
 * Private Messaging SSE Store - manages Server-Sent Events connections for private messages
 * Pattern: One connection per character, events broadcast to that character's connection
 */
class PrivateMessagingSSEStore {
	private connections: Map<string, PrivateMessagingSSEConnection> = new Map();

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

		// Close the writer
		try {
			connection.writer.close();
		} catch (error) {
			// Already closed, ignore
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

		// Mark as closed first
		this.markConnectionAsClosed(connection_id);

		// Remove from map
		this.connections.delete(connection_id);
		return true;
	};

	/**
	 * Broadcast an event to a specific character
	 */
	broadcastToCharacter = async (
		character_id: number,
		event_type: string,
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
						console.error(`Error writing to private messaging SSE connection ${connection_id}:`, error);
						// Remove failed connection
						this.removeConnection(connection_id);
					});
				broadcast_promises.push(promise);
			}
		}

		await Promise.all(broadcast_promises);
	};

	/**
	 * Broadcast an event to multiple characters
	 */
	broadcastToCharacters = async (
		character_ids: number[],
		event_type: string,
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
						console.error(`Error writing to private messaging SSE connection ${connection_id}:`, error);
						// Remove failed connection
						this.removeConnection(connection_id);
					});
				broadcast_promises.push(promise);
			}
		}

		await Promise.all(broadcast_promises);
	};

	/**
	 * Clear all connections (for testing)
	 */
	clearAll = (): void => {
		for (const connection_id of this.connections.keys()) {
			this.removeConnection(connection_id);
		}
	};

	/**
	 * Get connection by ID (for testing)
	 */
	getConnection = (connection_id: string): PrivateMessagingSSEConnection | undefined => {
		return this.connections.get(connection_id);
	};

	/**
	 * Get all connections (for debugging)
	 */
	getAllConnections = (): Map<string, PrivateMessagingSSEConnection> => {
		return new Map(this.connections);
	};

	/**
	 * Check if a character has an active connection
	 */
	hasConnection = (character_id: number): boolean => {
		for (const connection of this.connections.values()) {
			if (connection.character_id === character_id && !connection.is_closed) {
				return true;
			}
		}
		return false;
	};

	/**
	 * Get connection ID for a character
	 */
	getConnectionId = (character_id: number): string | null => {
		for (const [connection_id, connection] of this.connections.entries()) {
			if (connection.character_id === character_id && !connection.is_closed) {
				return connection_id;
			}
		}
		return null;
	};

	/**
	 * Remove connection for a specific character
	 */
	removeByCharacter = (character_id: number): boolean => {
		const connection_id = this.getConnectionId(character_id);
		if (connection_id) {
			return this.removeConnection(connection_id);
		}
		return false;
	};

	/**
	 * Get count of active connections
	 */
	count = (): number => {
		return this.connections.size;
	};

	/**
	 * Get all connections for a character
	 */
	getCharacterConnections = (character_id: number): PrivateMessagingSSEConnection[] => {
		const results: PrivateMessagingSSEConnection[] = [];
		for (const connection of this.connections.values()) {
			if (connection.character_id === character_id) {
				results.push(connection);
			}
		}
		return results;
	};
}

// Singleton instance
export const privateMessagingSSEStore = new PrivateMessagingSSEStore();
