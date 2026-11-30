// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

/**
 * Presence data stored in memory for volatile states
 */
export interface PresenceData {
	character_id: number;
	location_id: number;
	connection_id: string | null;
	connected_at: Date | null;
	is_writing: boolean;
	last_activity_at: Date;
}

/**
 * In-memory store for volatile presence states
 * Manages "is_writing" and real-time online status
 * Separate from DB character_presence which stores persistent historical data
 */
class PresenceStore {
	private presence: Map<string, PresenceData> = new Map(); // key: "character_id:location_id"

	/**
	 * Generate map key from character and location IDs
	 */
	private getKey = (character_id: number, location_id: number): string => {
		return `${character_id}:${location_id}`;
	};

	/**
	 * Updates presence for a character in a location
	 */
	upsert = (character_id: number, location_id: number, data: Partial<PresenceData>): void => {
		const key = this.getKey(character_id, location_id);
		const existing = this.presence.get(key);

		if (existing) {
			// Update existing presence
			this.presence.set(key, {
				...existing,
				...data,
				last_activity_at: new Date()
			});
		} else {
			// Create new presence
			this.presence.set(key, {
				character_id,
				location_id,
				connection_id: null,
				connected_at: null,
				is_writing: false,
				...data,
				last_activity_at: new Date()
			});
		}
	};

	/**
	 * Updates writing status for a character in a location
	 */
	setWriting = (character_id: number, location_id: number, is_writing: boolean): void => {
		const key = this.getKey(character_id, location_id);
		const existing = this.presence.get(key);

		if (existing) {
			this.presence.set(key, {
				...existing,
				is_writing,
				last_activity_at: new Date()
			});
		} else {
			// Create new presence with writing status
			this.presence.set(key, {
				character_id,
				location_id,
				connection_id: null,
				connected_at: null,
				is_writing,
				last_activity_at: new Date()
			});
		}
	};

	/**
	 * Gets all characters present in a location
	 */
	getByLocation = (location_id: number): PresenceData[] => {
		const results: PresenceData[] = [];

		for (const presence of this.presence.values()) {
			if (presence.location_id === location_id) {
				results.push(presence);
			}
		}

		return results;
	};

	/**
	 * Gets specific character presence
	 */
	get = (character_id: number, location_id: number): PresenceData | null => {
		const key = this.getKey(character_id, location_id);
		return this.presence.get(key) || null;
	};

	/**
	 * Checks if a character has an active connection in a location
	 */
	hasConnection = (character_id: number, location_id: number): boolean => {
		const key = this.getKey(character_id, location_id);
		const presence = this.presence.get(key);
		return presence !== undefined && presence.connection_id !== null;
	};

	/**
	 * Removes presence (logout or disconnect)
	 */
	remove = (character_id: number, location_id: number): void => {
		const key = this.getKey(character_id, location_id);
		this.presence.delete(key);
	};

	/**
	 * Removes inactive presence (for cleanup job)
	 * @param inactivity_hours - Number of hours of inactivity
	 * @returns Array of removed character/location pairs
	 */
	removeInactive = (inactivity_hours: number): { character_id: number; location_id: number }[] => {
		const removed: { character_id: number; location_id: number }[] = [];
		const cutoff = new Date();
		cutoff.setHours(cutoff.getHours() - inactivity_hours);

		for (const [key, presence] of this.presence.entries()) {
			if (presence.last_activity_at < cutoff) {
				this.presence.delete(key);
				removed.push({
					character_id: presence.character_id,
					location_id: presence.location_id
				});
			}
		}

		return removed;
	};

	/**
	 * Get all presences (for debugging/testing)
	 */
	getAll = (): PresenceData[] => {
		return Array.from(this.presence.values());
	};

	/**
	 * Clear all presences (for testing)
	 */
	clear = (): void => {
		this.presence.clear();
	};

	/**
	 * Get count of active presences
	 */
	count = (): number => {
		return this.presence.size;
	};

	/**
	 * Sync with SSE store - update connection_id and connected_at from active connection
	 */
	syncWithSSE = (
		character_id: number,
		location_id: number,
		connection_id: string,
		connected_at: Date
	): void => {
		const key = this.getKey(character_id, location_id);
		const existing = this.presence.get(key);

		if (existing) {
			this.presence.set(key, {
				...existing,
				connection_id,
				connected_at,
				last_activity_at: new Date()
			});
		} else {
			this.presence.set(key, {
				character_id,
				location_id,
				connection_id,
				connected_at,
				is_writing: false,
				last_activity_at: new Date()
			});
		}
	};

	/**
	 * Disconnect character - clear connection_id but keep record
	 * This is called on SSE disconnect; DB cleanup is handled by background job
	 */
	disconnectCharacter = (character_id: number, location_id: number): void => {
		const key = this.getKey(character_id, location_id);
		const existing = this.presence.get(key);

		if (existing) {
			this.presence.set(key, {
				...existing,
				connection_id: null,
				connected_at: null,
				is_writing: false,
				last_activity_at: new Date()
			});
		}
	};

	/**
	 * Update connection ID for a presence
	 */
	setConnectionId = (
		character_id: number,
		location_id: number,
		connection_id: string | null
	): void => {
		const key = this.getKey(character_id, location_id);
		const existing = this.presence.get(key);

		if (existing) {
			this.presence.set(key, {
				...existing,
				connection_id,
				last_activity_at: new Date()
			});
		}
	};
}

// Export singleton instance
export const presenceStore = new PresenceStore();
