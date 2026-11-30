import type { Settings } from "$lib/types/settings";

// Default settings values
const DEFAULT_SETTINGS: Required<Settings> = {
	chat_notifications_enabled: false,
	messaging_notifications_enabled: false,
	board_notifications_enabled: false,
	font_size: 'medium',
	chat_layout: 'compact'
};

/**
 * Singleton settings manager for handling user settings state
 */
class SettingsManager {
	private static instance: SettingsManager;
	private settings: Settings = $state({ ...DEFAULT_SETTINGS });

	private constructor() { }

	static getInstance = (): SettingsManager => {
		if (!SettingsManager.instance) {
			SettingsManager.instance = new SettingsManager();
		}
		return SettingsManager.instance;
	}

	/**
	 * Set settings (called from layout when data loads)
	 */
	setSettings = (settings: Settings) => {
		this.settings = { ...settings };
	}

	/**
	 * Get current settings
	 */
	getSettings = (): Settings => {
		return this.settings;
	}

	/**
	 * Update settings locally (used after API updates)
	 */
	updateSettings = (partial_settings: Partial<Settings>) => {
		this.settings = { ...this.settings, ...partial_settings };
	}

	/**
	 * Reset settings to defaults
	 */
	resetSettings = () => {
		this.settings = { ...DEFAULT_SETTINGS };
	}
}

export const settingsManager = SettingsManager.getInstance();
