// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2026-03-01
//

import {
	HEARTBEAT_INTERVAL_MS,
	HEARTBEAT_ACTIVITY_EVENTS,
	HEARTBEAT_ACTIVITY_THROTTLE_MS
} from '$config/heartbeat_client';

/**
 * Singleton manager for sending heartbeat pings to the server.
 * Tracks user activity to differentiate online vs idle.
 */
class HeartbeatManager {
	private static instance: HeartbeatManager;

	private interval_id: ReturnType<typeof setInterval> | null = null;
	private is_user_active: boolean = true;
	private throttle_timeout: ReturnType<typeof setTimeout> | null = null;
	private is_started: boolean = false;

	private constructor() {}

	static getInstance = (): HeartbeatManager => {
		if (!HeartbeatManager.instance) {
			HeartbeatManager.instance = new HeartbeatManager();
		}
		return HeartbeatManager.instance;
	};

	/**
	 * Start the heartbeat system: registers event listeners and begins interval
	 */
	start = () => {
		if (this.is_started) return;
		this.is_started = true;
		this.is_user_active = true;

		// Register activity listeners
		for (const event_name of HEARTBEAT_ACTIVITY_EVENTS) {
			window.addEventListener(event_name, this.handleActivityEvent, { passive: true });
		}
		document.addEventListener('visibilitychange', this.handleVisibilityChange);
		window.addEventListener('beforeunload', this.handleBeforeUnload);

		// Send first heartbeat immediately
		this.sendHeartbeat();

		// Start periodic heartbeat
		this.interval_id = setInterval(() => {
			this.sendHeartbeat();
		}, HEARTBEAT_INTERVAL_MS);
	};

	/**
	 * Stop the heartbeat system: clears interval and removes listeners
	 */
	stop = () => {
		if (!this.is_started) return;
		this.is_started = false;

		if (this.interval_id !== null) {
			clearInterval(this.interval_id);
			this.interval_id = null;
		}

		if (this.throttle_timeout !== null) {
			clearTimeout(this.throttle_timeout);
			this.throttle_timeout = null;
		}

		for (const event_name of HEARTBEAT_ACTIVITY_EVENTS) {
			window.removeEventListener(event_name, this.handleActivityEvent);
		}
		document.removeEventListener('visibilitychange', this.handleVisibilityChange);
		window.removeEventListener('beforeunload', this.handleBeforeUnload);
	};

	/**
	 * Throttled handler for user activity events
	 */
	private handleActivityEvent = () => {
		if (this.throttle_timeout !== null) return;

		this.is_user_active = true;

		this.throttle_timeout = setTimeout(() => {
			this.throttle_timeout = null;
		}, HEARTBEAT_ACTIVITY_THROTTLE_MS);
	};

	/**
	 * Handle visibility change (tab hidden/shown)
	 */
	private handleVisibilityChange = () => {
		if (document.visibilityState === 'visible') {
			// Tab became visible again -- mark as active and send immediate heartbeat
			this.is_user_active = true;
			this.sendHeartbeat();
		}
	};

	/**
	 * Handle page unload -- send beacon for immediate offline detection
	 */
	private handleBeforeUnload = () => {
		navigator.sendBeacon('/api/heartbeat/disconnect');
	};

	/**
	 * Send heartbeat to the server
	 */
	private sendHeartbeat = async () => {
		try {
			await fetch('/api/heartbeat', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				credentials: 'include',
				body: JSON.stringify({ is_active: this.is_user_active })
			});

			// After sending, reset activity flag. It will be re-set by next user interaction.
			this.is_user_active = false;
		} catch {
			// Network error -- heartbeat will retry on next interval
		}
	};
}

export const heartbeatManager = HeartbeatManager.getInstance();
