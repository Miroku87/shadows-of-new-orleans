// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

/**
 * Tab sync manager for coordinating state across browser tabs
 * Uses BroadcastChannel to communicate between tabs
 */
export class TabSyncManager {
	private channel: BroadcastChannel | null = null;
	private listeners: Set<(message: TabSyncMessage) => void> = new Set();

	constructor(channel_name: string = 'chat_presence') {
		// Check if BroadcastChannel is available
		if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
			try {
				this.channel = new BroadcastChannel(channel_name);
				this.channel.onmessage = (event) => {
					this.notifyListeners(event.data);
				};
			} catch (err) {
				console.warn('BroadcastChannel not available:', err);
				this.channel = null;
			}
		}
	}

	/**
	 * Send a message to all tabs
	 */
	postMessage = (message: TabSyncMessage): void => {
		if (!this.channel) {
			console.warn('BroadcastChannel not available');
			return;
		}
		this.channel.postMessage(message);
	};

	/**
	 * Notify listeners of a message
	 */
	private notifyListeners = (message: TabSyncMessage): void => {
		for (const listener of this.listeners) {
			try {
				listener(message);
			} catch (err) {
				console.error('Error in tab sync listener:', err);
			}
		}
	};

	/**
	 * Subscribe to tab sync messages
	 */
	subscribe = (listener: (message: TabSyncMessage) => void): (() => void) => {
		this.listeners.add(listener);
		// Return unsubscribe function
		return () => {
			this.listeners.delete(listener);
		};
	};

	/**
	 * Notify other tabs that character is now active participant in a location
	 */
	notifyActiveParticipant = (character_id: number, location_id: number, connection_id: string): void => {
		this.postMessage({
			type: 'ACTIVE_PARTICIPANT_CHANGED',
			data: {
				character_id,
				location_id,
				connection_id
			}
		});
	};

	/**
	 * Notify other tabs that character is now spectator in a location
	 */
	notifySpectator = (character_id: number, location_id: number, connection_id: string): void => {
		this.postMessage({
			type: 'SPECTATOR_CHANGED',
			data: {
				character_id,
				location_id,
				connection_id
			}
		});
	};

	/**
	 * Cleanup resources
	 */
	destroy = (): void => {
		if (this.channel) {
			this.channel.close();
			this.channel = null;
		}
		this.listeners.clear();
	};
}

/**
 * Message types for tab sync
 */
export type TabSyncMessage = {
	type: 'ACTIVE_PARTICIPANT_CHANGED' | 'SPECTATOR_CHANGED';
	data: {
		character_id: number;
		location_id: number;
		connection_id: string;
	};
};

// Export singleton instance (will be created per page context)
let instance: TabSyncManager | null = null;

export const getTabSyncManager = (): TabSyncManager => {
	if (!instance) {
		instance = new TabSyncManager();
	}
	return instance;
};
