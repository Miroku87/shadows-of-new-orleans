// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { SSE_EVENT, SSE_CUSTOM_EVENTS, type SSEEventType } from '$lib/types/sse';
import { SSE_RECONNECT_DELAYS } from '$config/chat_client';
import { createEventSystem, type EventSystemMixin } from '$lib/utils/event_system_mixin';

/**
 * Chat SSE Manager - Manages Server-Sent Events connection for real-time chat updates
 * Singleton class that handles SSE connection, event listeners, and automatic reconnection
 */
class ChatSSEManager implements EventSystemMixin {
	private event_source: EventSource | null = $state(null);
	private location_id: number | null = $state(null);
	private character_id: number | null = $state(null);
	private is_spectator: boolean = $state(false);
	private reconnect_attempt: number = 0;
	private reconnect_timeout: ReturnType<typeof setTimeout> | null = null;
	private is_manually_disconnected: boolean = false;
	private connection_metadata: Map<number, { conn_id: string; seq: number; timestamp: number }> = new Map();
	private last_known_location_id: number | null = null;
	private should_participate: boolean = false;

	// Event system
	private event_system = createEventSystem();

	// Expose event system methods
	on = this.event_system.on;
	off = this.event_system.off;
	once = this.event_system.once;
	emit = this.event_system.emit;

	/**
	 * Connect to SSE stream for a specific location
	 * @param location_id - Location to connect to
	 * @param character_id - Character ID
	 * @param should_participate - If true, join as active participant; if false, join as spectator
	 * @param force_reconnect - If true, reconnect even if already connected to this location (used when toggling participation mode)
	 */
	connect = (location_id: number, character_id: number, should_participate: boolean = true, force_reconnect: boolean = false): void => {
		// If connecting to a different location, emit disconnect event for previous location
		if (this.event_source && this.last_known_location_id && this.last_known_location_id !== location_id) {
			this.emit(SSE_CUSTOM_EVENTS.DISCONNECTED_FROM_LOCATION, { location_id: this.last_known_location_id });
		}

		// Prevent multiple connections to the same location (unless forcing reconnect)
		if (this.event_source && this.location_id === location_id && !force_reconnect) {
			return;
		}

		// Close existing connection if switching location or forcing reconnect
		if (this.event_source) {
			this.event_source.close();
			this.event_source = null;
		}

		this.location_id = location_id;
		this.last_known_location_id = location_id;
		this.character_id = character_id;
		this.should_participate = should_participate;
		this.is_manually_disconnected = false;

		this.createConnection();
	};

	/**
	 * Disconnect from SSE stream
	 */
	disconnect = (): void => {
		this.is_manually_disconnected = true;

		if (this.reconnect_timeout) {
			clearTimeout(this.reconnect_timeout);
			this.reconnect_timeout = null;
		}

		if (this.event_source) {
			this.event_source.close();
			this.event_source = null;
		}

		this.location_id = null;
		this.character_id = null;
		this.reconnect_attempt = 0;
	};

	/**
	 * Create EventSource connection
	 */
	private createConnection = (): void => {
		if (!this.location_id || !this.character_id) {
			return;
		}

		const url = `/api/chat/${this.location_id}/stream?character_id=${this.character_id}&participate=${this.should_participate}`;
		this.event_source = new EventSource(url, { withCredentials: true });

		// Register event listeners
		this.registerEventListeners();

		// Handle connection open (successful connection)
		this.event_source.addEventListener('open', this.handleOpen);

		// Handle connection errors
		this.event_source.onerror = this.handleError;
	};

	/**
	 * Register all SSE event listeners
	 */
	private registerEventListeners = (): void => {
		if (!this.event_source) {
			return;
		}

		// Register listener for each event type
		this.event_source.addEventListener(SSE_EVENT.CONNECTED, this.createEventHandler(SSE_EVENT.CONNECTED));
		this.event_source.addEventListener(SSE_EVENT.KEEP_ALIVE, this.createEventHandler(SSE_EVENT.KEEP_ALIVE));
		this.event_source.addEventListener(SSE_EVENT.NEW_MESSAGE, this.createEventHandler(SSE_EVENT.NEW_MESSAGE));
		this.event_source.addEventListener(SSE_EVENT.MESSAGE_DELETED, this.createEventHandler(SSE_EVENT.MESSAGE_DELETED));
		this.event_source.addEventListener(SSE_EVENT.DICE_ROLL_CANCELED, this.createEventHandler(SSE_EVENT.DICE_ROLL_CANCELED));
		this.event_source.addEventListener(SSE_EVENT.CHARACTER_JOINED, this.createEventHandler(SSE_EVENT.CHARACTER_JOINED));
		this.event_source.addEventListener(SSE_EVENT.CHARACTER_LEFT, this.createEventHandler(SSE_EVENT.CHARACTER_LEFT));
		this.event_source.addEventListener(SSE_EVENT.CHARACTER_WRITING, this.createEventHandler(SSE_EVENT.CHARACTER_WRITING));
		this.event_source.addEventListener(SSE_EVENT.CHARACTER_ACTIVITY_CHANGED, this.createEventHandler(SSE_EVENT.CHARACTER_ACTIVITY_CHANGED));
		this.event_source.addEventListener(SSE_EVENT.XP_GAINED, this.createEventHandler(SSE_EVENT.XP_GAINED));
		this.event_source.addEventListener(SSE_EVENT.FORCE_DISCONNECT, this.createEventHandler(SSE_EVENT.FORCE_DISCONNECT));
	};

	/**
	 * Check if presence event should be processed (not stale due to out-of-order delivery)
	 */
	private shouldProcessPresenceEvent = (data: Record<string, unknown>): boolean => {
		const character_id = data.character_id as number;
		const connection_id = data.connection_id as string;
		const sequence = data.sequence as number;
		const timestamp = data.timestamp as number;

		if (!character_id || !connection_id || sequence === undefined || !timestamp) {
			// Old format without versioning, process it
			return true;
		}

		const current = this.connection_metadata.get(character_id);

		if (!current) {
			// First event for this character
			this.connection_metadata.set(character_id, {
				conn_id: connection_id,
				seq: sequence,
				timestamp
			});
			return true;
		}

		// Different connection
		if (connection_id !== current.conn_id) {
			// Use timestamp to determine which is newer
			if (timestamp >= current.timestamp) {
				// New connection is newer, accept it
				this.connection_metadata.set(character_id, {
					conn_id: connection_id,
					seq: sequence,
					timestamp
				});
				return true;
			} else {
				// Old connection event arriving late, reject it
				console.log(`[SSE] Ignoring stale event from old connection ${connection_id}`);
				return false;
			}
		}

		// Same connection, check sequence
		if (sequence <= current.seq) {
			// Old or duplicate event
			console.log(`[SSE] Ignoring out-of-order event seq=${sequence} current=${current.seq}`);
			return false;
		}

		// Update sequence
		this.connection_metadata.set(character_id, {
			conn_id: connection_id,
			seq: sequence,
			timestamp
		});

		return true;
	};

	/**
	 * Create event handler for specific event type
	 */
	private createEventHandler = (event_type: SSEEventType) => {
		return (event: Event) => {
			if (!(event instanceof MessageEvent)) {
				return;
			}

			try {
				const data = JSON.parse(event.data) as Record<string, unknown>;

				// Special handling for CONNECTED event to extract spectator status
				if (event_type === SSE_EVENT.CONNECTED) {
					this.is_spectator = (data.is_spectator as boolean) || false;
				}

				// Special handling for presence events with versioning
				if (event_type === SSE_EVENT.CHARACTER_JOINED || event_type === SSE_EVENT.CHARACTER_LEFT) {
					if (!this.shouldProcessPresenceEvent(data)) {
						return; // Ignore stale event
					}
				}

				// Special handling for FORCE_DISCONNECT event
				if (event_type === SSE_EVENT.FORCE_DISCONNECT) {
					this.emit(SSE_CUSTOM_EVENTS.FORCE_DISCONNECT, data);
					return;
				}

				this.emit(event_type, data);
			} catch (error) {
				console.error(`Error parsing SSE event data for ${event_type}:`, error);
			}
		};
	};

	/**
	 * Handle successful connection open
	 */
	private handleOpen = (): void => {
		// Reset reconnection attempt counter on successful connection
		this.reconnect_attempt = 0;
	};

	/**
	 * Handle connection error
	 */
	private handleError = (): void => {
		// Close current connection
		if (this.event_source) {
			this.event_source.close();
			this.event_source = null;
		}

		// Don't reconnect if manually disconnected
		if (this.is_manually_disconnected) {
			return;
		}

		// Attempt reconnection with exponential backoff
		this.scheduleReconnect();
	};

	/**
	 * Schedule reconnection with exponential backoff
	 */
	private scheduleReconnect = (): void => {
		if (this.reconnect_timeout) {
			clearTimeout(this.reconnect_timeout);
		}

		// Get delay for current attempt (cap at last delay in array)
		const delay_index = Math.min(this.reconnect_attempt, SSE_RECONNECT_DELAYS.length - 1);
		const delay = SSE_RECONNECT_DELAYS[delay_index];

		this.reconnect_timeout = setTimeout(() => {
			this.reconnect_attempt++;
			this.createConnection();
		}, delay);
	};

	/**
	 * Check if currently connected as spectator
	 */
	isSpectator = (): boolean => {
		return this.is_spectator;
	};
}

// Singleton instance
export const chatSSEManager = new ChatSSEManager();
