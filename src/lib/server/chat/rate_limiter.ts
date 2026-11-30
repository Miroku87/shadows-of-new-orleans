// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

/**
 * Rate limiter entry
 */
interface RateLimitEntry {
	character_id: number;
	location_id: number;
	timestamps: number[]; // Array of unix timestamps (ms)
}

/**
 * Simple in-memory rate limiter for chat messages
 * Implements sliding window algorithm
 */
export class RateLimiter {
	private entries: Map<string, RateLimitEntry> = new Map(); // key: "character_id:location_id"

	/**
	 * Generate map key from character and location IDs
	 */
	private getKey = (character_id: number, location_id: number): string => {
		return `${character_id}:${location_id}`;
	};

	/**
	 * Check if a character can send a message (rate limit check)
	 * @param character_id - Character ID
	 * @param location_id - Location ID
	 * @param max_requests - Maximum requests allowed in window
	 * @param window_ms - Time window in milliseconds
	 * @returns true if allowed, false if rate limited
	 */
	check = (
		character_id: number,
		location_id: number,
		max_requests: number,
		window_ms: number
	): boolean => {
		const key = this.getKey(character_id, location_id);
		const now = Date.now();
		const cutoff = now - window_ms;

		let entry = this.entries.get(key);

		if (!entry) {
			// First request - create entry
			entry = {
				character_id,
				location_id,
				timestamps: [now]
			};
			this.entries.set(key, entry);
			return true;
		}

		// Remove timestamps outside the window
		entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

		// Check if limit exceeded
		if (entry.timestamps.length >= max_requests) {
			return false;
		}

		// Add new timestamp
		entry.timestamps.push(now);
		this.entries.set(key, entry);

		return true;
	};

	/**
	 * Get remaining requests for a character in a location
	 * @param character_id - Character ID
	 * @param location_id - Location ID
	 * @param max_requests - Maximum requests allowed
	 * @param window_ms - Time window in milliseconds
	 * @returns Number of remaining requests
	 */
	getRemaining = (
		character_id: number,
		location_id: number,
		max_requests: number,
		window_ms: number
	): number => {
		const key = this.getKey(character_id, location_id);
		const now = Date.now();
		const cutoff = now - window_ms;

		const entry = this.entries.get(key);

		if (!entry) {
			return max_requests;
		}

		// Remove timestamps outside the window
		entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

		return Math.max(0, max_requests - entry.timestamps.length);
	};

	/**
	 * Reset rate limit for a character in a location (for testing/admin)
	 */
	reset = (character_id: number, location_id: number): void => {
		const key = this.getKey(character_id, location_id);
		this.entries.delete(key);
	};

	/**
	 * Clear all rate limit entries (for testing)
	 */
	clear = (): void => {
		this.entries.clear();
	};

	/**
	 * Clean up old entries (run periodically)
	 * Removes entries where all timestamps are older than window_ms
	 */
	cleanup = (window_ms: number): void => {
		const now = Date.now();
		const cutoff = now - window_ms;

		for (const [key, entry] of this.entries.entries()) {
			// Remove old timestamps
			entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

			// If no timestamps remain, remove entry
			if (entry.timestamps.length === 0) {
				this.entries.delete(key);
			}
		}
	};

	/**
	 * Get count of active rate limit entries
	 */
	count = (): number => {
		return this.entries.size;
	};
}

// Export singleton instance
export const rateLimiter = new RateLimiter();

// Cleanup task: run every 5 minutes to remove stale entries
setInterval(() => {
	rateLimiter.cleanup(60 * 60 * 1000); // Clean entries older than 1 hour
}, 5 * 60 * 1000);
