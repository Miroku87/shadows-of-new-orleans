// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

/**
 * Generic notification options for the Notification API
 */
export interface NotificationOptions {
	title: string;
	body: string;
	icon?: string;
	tag?: string;
	data?: unknown;
	onClick?: () => void;
}

/**
 * Global notification manager singleton
 * Handles browser notification permissions and display
 * Generic and reusable for any type of notification (chat, alerts, etc.)
 */
class NotificationManager {
	permission = $state<NotificationPermission>('default');

	constructor() {
		this.initializePermission();
	}

	/**
	 * Initialize permission state from browser
	 */
	private initializePermission = () => {
		if (typeof window !== 'undefined' && 'Notification' in window) {
			this.permission = Notification.permission as NotificationPermission;
		}
	};

	/**
	 * Request notification permission from user
	 */
	requestPermission = async (): Promise<NotificationPermission> => {
		if (typeof window === 'undefined' || !('Notification' in window)) {
			return 'denied';
		}

		if (this.permission !== 'default') {
			return this.permission;
		}

		const result = await Notification.requestPermission();
		this.permission = result;
		return result;
	};

	/**
	 * Check if tab is visible and has focus
	 */
	isTabVisible = (): boolean => {
		if (typeof window === 'undefined') return false;
		return !document.hidden && document.hasFocus();
	};

	/**
	 * Show a notification with given options
	 */
	showNotification = (options: NotificationOptions): Notification | null => {
		if (typeof window === 'undefined' || !('Notification' in window)) {
			return null;
		}

		if (this.permission !== 'granted') {
			return null;
		}

		const notification = new Notification(options.title, {
			body: options.body,
			icon: options.icon,
			tag: options.tag,
			data: options.data
		});

		if (options.onClick) {
			notification.onclick = () => {
				options.onClick?.();
				notification.close();
			};
		}

		return notification;
	};
}

export const notificationManager = new NotificationManager();
