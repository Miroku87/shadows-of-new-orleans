/**
 * System SSE Manager - handles the system-wide SSE connection for real-time events
 * Listens for admin-triggered events like force refresh and login lock enforcement
 */

const RECONNECT_DELAY = 5000;

/**
 * System SSE Manager - Singleton for managing the system-wide SSE connection
 */
class SystemSSEManager {
	private sse_connection: EventSource | null = $state(null);
	private sse_connected: boolean = $state(false);

	/**
	 * Connect to the system SSE stream
	 */
	connectSSE = () => {
		if (this.sse_connection) {
			return;
		}

		try {
			const event_source = new EventSource('/api/system/stream');

			event_source.addEventListener('connected', () => {
				this.sse_connected = true;
				console.log('[SystemSSE] Connection established');
			});

			event_source.addEventListener('force_refresh', () => {
				console.log('[SystemSSE] Force refresh received, reloading...');
				window.location.reload();
			});

			event_source.onerror = () => {
				this.sse_connected = false;
				console.error('[SystemSSE] Connection error, attempting reconnect');
				this.disconnectSSE();

				setTimeout(() => {
					if (!this.sse_connection) {
						this.connectSSE();
					}
				}, RECONNECT_DELAY);
			};

			this.sse_connection = event_source;
		} catch (err) {
			console.error('[SystemSSE] Error creating connection:', err);
		}
	};

	/**
	 * Disconnect from the system SSE stream
	 */
	disconnectSSE = () => {
		if (this.sse_connection) {
			this.sse_connection.close();
			this.sse_connection = null;
			this.sse_connected = false;
		}
	};

	/**
	 * Check if the SSE connection is active
	 */
	get is_connected(): boolean {
		return this.sse_connected;
	}
}

export const systemSSEManager = new SystemSSEManager();
