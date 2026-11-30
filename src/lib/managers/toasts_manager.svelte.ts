// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-29
//

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastNotification {
	id: string;
	message: string;
	type: ToastType;
	duration: number;
}

/**
 * Singleton toast manager for handling toast notifications
 */
class ToastsManager {
	private static instance: ToastsManager;

	private toasts: ToastNotification[] = $state([]);
	private next_id = 0;

	private constructor() {}

	static getInstance = (): ToastsManager => {
		if (!ToastsManager.instance) {
			ToastsManager.instance = new ToastsManager();
		}
		return ToastsManager.instance;
	};

	/**
	 * Show a toast notification
	 */
	showToast = (
		message: string,
		type: ToastType = 'info',
		duration: number = 3000
	): string => {
		const id = `toast-${this.next_id++}`;
		const toast: ToastNotification = { id, message, type, duration };

		this.toasts = [...this.toasts, toast];

		if (duration > 0) {
			setTimeout(() => {
				this.dismissToast(id);
			}, duration);
		}

		return id;
	};

	/**
	 * Dismiss a specific toast
	 */
	dismissToast = (id: string): void => {
		this.toasts = this.toasts.filter(t => t.id !== id);
	};

	/**
	 * Get all active toasts
	 */
	getToasts = (): ToastNotification[] => {
		return this.toasts;
	};

	/**
	 * Clear all toasts
	 */
	clearAll = (): void => {
		this.toasts = [];
	};
}

export const toastsManager = ToastsManager.getInstance();
