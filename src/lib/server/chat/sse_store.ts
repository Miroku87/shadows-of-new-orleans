// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { randomUUID } from 'crypto';
import type { SSEEventType } from '$lib/types/sse';

export interface SSEConnection {
	location_id: number;
	character_id: number;
	writer: WritableStreamDefaultWriter;
	is_closed: boolean;
	connection_id: string;
	connection_sequence: number;
	connected_at: Date;
}

/**
 * SSE Store - manages Server-Sent Events connections
 * Stores active connections and provides methods to broadcast events
 */
class SSEStore {
	private connections: Map<string, SSEConnection> = new Map();
	private connection_counters: Map<string, number> = new Map();

	/**
	 * Add a new SSE connection
	 * @param connection - Connection details (is_closed will be set to false)
	 * @returns Connection ID
	 */
	addConnection = (connection: Omit<SSEConnection, 'is_closed' | 'connection_id' | 'connection_sequence' | 'connected_at'> & { connected_at?: Date }): string => {
		const connection_id = randomUUID();
		this.connections.set(connection_id, {
			...connection,
			connection_id,
			connection_sequence: 0,
			is_closed: false,
			connected_at: connection.connected_at || new Date()
		});
		this.connection_counters.set(connection_id, 0);
		return connection_id;
	};

	/**
	 * Mark connection as closed without removing it
	 * @param connection_id - Connection ID to mark as closed
	 * @returns true if connection was found and marked, false if not found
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
	 * @param connection_id - Connection ID to remove
	 * @returns true if connection was removed, false if not found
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
	 * Broadcast an event to all connections in a location
	 * @param location_id - Location ID
	 * @param event_type - Event type
	 * @param data - Event data
	 */
	broadcast = async (
		location_id: number,
		event_type: SSEEventType,
		data: Record<string, unknown>
	): Promise<void> => {
		const encoder = new TextEncoder();
		const event_data = `event: ${event_type}\ndata: ${JSON.stringify(data)}\n\n`;
		const encoded_data = encoder.encode(event_data);

		const broadcast_promises: Promise<void>[] = [];

		for (const [connection_id, connection] of this.connections.entries()) {
			if (connection.location_id === location_id && !connection.is_closed) {
				const promise = connection.writer
					.write(encoded_data)
					.catch((error: Error) => {
						console.error(`Error writing to SSE connection ${connection_id}:`, error);
						// Remove failed connection
						this.removeConnection(connection_id);
					});
				broadcast_promises.push(promise);
			}
		}

		await Promise.all(broadcast_promises);
	};

	/**
	 * Broadcast an event to specific characters in a location
	 * @param location_id - Location ID
	 * @param character_ids - Character IDs to broadcast to
	 * @param event_type - Event type
	 * @param data - Event data
	 */
	broadcastToCharacters = async (
		location_id: number,
		character_ids: number[],
		event_type: SSEEventType,
		data: Record<string, unknown>
	): Promise<void> => {
		const encoder = new TextEncoder();
		const event_data = `event: ${event_type}\ndata: ${JSON.stringify(data)}\n\n`;
		const encoded_data = encoder.encode(event_data);

		const character_id_set = new Set(character_ids);
		const broadcast_promises: Promise<void>[] = [];

		for (const [connection_id, connection] of this.connections.entries()) {
			if (
				connection.location_id === location_id &&
				character_id_set.has(connection.character_id) &&
				!connection.is_closed
			) {
				const promise = connection.writer
					.write(encoded_data)
					.catch((error: Error) => {
						console.error(`Error writing to SSE connection ${connection_id}:`, error);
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
	getConnection = (connection_id: string): SSEConnection | undefined => {
		return this.connections.get(connection_id);
	};

	/**
	 * Get all connections (for debugging)
	 */
	getAllConnections = (): Map<string, SSEConnection> => {
		return new Map(this.connections);
	};

	/**
	 * Check if a character has an active connection in a location
	 * @param character_id - Character ID
	 * @param location_id - Location ID
	 * @returns true if connection exists
	 */
	hasConnection = (character_id: number, location_id: number): boolean => {
		for (const connection of this.connections.values()) {
			if (connection.character_id === character_id && connection.location_id === location_id) {
				return true;
			}
		}
		return false;
	};

	/**
	 * Broadcast to masters only in a location
	 * @param location_id - Location ID
	 * @param master_character_ids - Character IDs of masters in location
	 * @param event_type - Event type
	 * @param data - Event data
	 */
	broadcastToMasters = async (
		location_id: number,
		master_character_ids: number[],
		event_type: SSEEventType,
		data: Record<string, unknown>
	): Promise<void> => {
		return this.broadcastToCharacters(location_id, master_character_ids, event_type, data);
	};

	/**
	 * Get connection ID for a character in a location
	 * @param character_id - Character ID
	 * @param location_id - Location ID
	 * @returns Connection ID or null if not found
	 */
	getConnectionId = (character_id: number, location_id: number): string | null => {
		for (const [connection_id, connection] of this.connections.entries()) {
			if (connection.character_id === character_id && connection.location_id === location_id) {
				return connection_id;
			}
		}
		return null;
	};

	/**
	 * Remove connection for a specific character in a location
	 * @param character_id - Character ID
	 * @param location_id - Location ID
	 * @returns true if connection was removed
	 */
	removeByCharacterAndLocation = (character_id: number, location_id: number): boolean => {
		const connection_id = this.getConnectionId(character_id, location_id);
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
	 * Get connections for a specific location
	 */
	getConnectionsByLocation = (location_id: number): SSEConnection[] => {
		const results: SSEConnection[] = [];
		for (const connection of this.connections.values()) {
			if (connection.location_id === location_id) {
				results.push(connection);
			}
		}
		return results;
	};

	/**
	 * Get active presence by location (source of truth for who is online)
	 * Returns only non-closed connections
	 */
	getActivePresenceByLocation = (location_id: number): { character_id: number; connection_id: string; connected_at: Date }[] => {
		const results: { character_id: number; connection_id: string; connected_at: Date }[] = [];
		for (const connection of this.connections.values()) {
			if (connection.location_id === location_id && !connection.is_closed) {
				results.push({
					character_id: connection.character_id,
					connection_id: connection.connection_id,
					connected_at: connection.connected_at
				});
			}
		}
		return results;
	};

	/**
	 * Get all connections for a character except in specified location
	 */
	getCharacterConnectionsExcept = (character_id: number, exclude_location_id: number): SSEConnection[] => {
		const results: SSEConnection[] = [];
		for (const connection of this.connections.values()) {
			if (connection.character_id === character_id && connection.location_id !== exclude_location_id) {
				results.push(connection);
			}
		}
		return results;
	};

	/**
	 * Get all connections for a character in a specific location
	 */
	getCharacterConnectionsByLocation = (character_id: number, location_id: number): SSEConnection[] => {
		const results: SSEConnection[] = [];
		for (const connection of this.connections.values()) {
			if (connection.character_id === character_id && connection.location_id === location_id) {
				results.push(connection);
			}
		}
		return results;
	};

	/**
	 * Get next sequence number for a connection
	 */
	private getNextSequence = (connection_id: string): number => {
		const current = this.connection_counters.get(connection_id) || 0;
		const next = current + 1;
		this.connection_counters.set(connection_id, next);
		return next;
	};

	/**
	 * Broadcast an event with sequence number for presence versioning
	 */
	broadcastWithSequence = async (
		location_id: number,
		event_type: SSEEventType,
		data: Record<string, unknown>,
		source_connection_id: string
	): Promise<void> => {
		const sequence = this.getNextSequence(source_connection_id);
		const source_connection = this.connections.get(source_connection_id);

		const enhanced_data = {
			...data,
			connection_id: source_connection_id,
			sequence,
			timestamp: Date.now(),
			connected_at: source_connection?.connected_at?.toISOString()
		};

		await this.broadcast(location_id, event_type, enhanced_data);
	};
}

// Singleton instance
export const sseStore = new SSEStore();
