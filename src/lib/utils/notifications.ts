import { notificationManager } from "$lib/managers/notification_manager.svelte";
import { settingsManager } from "$lib/managers/settings_manager.svelte";
import { toastsManager } from "$lib/managers/toasts_manager.svelte";
import type { Settings } from "$lib/types/settings";

/**
 * Request notification permission at login and handle the response
 * If permission is denied, automatically disables chat notifications in settings
 */
export const requestPermissionAtLogin = async (): Promise<void> => {
	const result = await notificationManager.requestPermission();
	if (result === "denied") {
		try {
			// Update settings in API to disable notifications
			const response = await fetch("/api/settings", {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					chat_notifications_enabled: false
				}),
				credentials: "include"
			});

			if (response.ok) {
				const updated_settings: Settings = await response.json();
				settingsManager.setSettings(updated_settings);
			}
		} catch (err) {
			console.error("Error updating settings after permission denial:", err);
		}

		toastsManager.showToast(
			"I permessi per le notifiche sono stati negati. Attivali nelle impostazioni del browser per usare questa funzionalità.",
			"error"
		);
	}
};
