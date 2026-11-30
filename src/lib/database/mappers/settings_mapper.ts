// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import type { Settings } from '$lib/types/settings';

// DB row type for characters_settings
interface SettingDbRow {
	id: number;
	character_id: number;
	name: string;
	value: string;
}

// Default values for settings
const DEFAULT_SETTINGS: Required<Settings> = {
	chat_notifications_enabled: false,
	messaging_notifications_enabled: false,
	board_notifications_enabled: false,
	font_size: 'medium',
	chat_layout: 'compact'
};

/**
 * Maps database rows to Settings object with validation and defaults
 */
export const mapDbRowsToSettings = (rows: SettingDbRow[]): Settings => {
	const settings: Settings = { ...DEFAULT_SETTINGS };

	for (const row of rows) {
		switch (row.name) {
			case 'chat_notifications_enabled':
				// Parse boolean from string
				const chat_bool_value = row.value.toLowerCase();
				if (chat_bool_value === 'true' || chat_bool_value === 'false') {
					settings.chat_notifications_enabled = chat_bool_value === 'true';
				} else {
					console.warn(
						`Invalid value for chat_notifications_enabled: "${row.value}". Using default: false`
					);
					settings.chat_notifications_enabled = DEFAULT_SETTINGS.chat_notifications_enabled;
				}
				break;

			case 'messaging_notifications_enabled':
				// Parse boolean from string
				const messaging_bool_value = row.value.toLowerCase();
				if (messaging_bool_value === 'true' || messaging_bool_value === 'false') {
					settings.messaging_notifications_enabled = messaging_bool_value === 'true';
				} else {
					console.warn(
						`Invalid value for messaging_notifications_enabled: "${row.value}". Using default: false`
					);
					settings.messaging_notifications_enabled = DEFAULT_SETTINGS.messaging_notifications_enabled;
				}
				break;

			case 'board_notifications_enabled':
				// Parse boolean from string
				const board_bool_value = row.value.toLowerCase();
				if (board_bool_value === 'true' || board_bool_value === 'false') {
					settings.board_notifications_enabled = board_bool_value === 'true';
				} else {
					console.warn(
						`Invalid value for board_notifications_enabled: "${row.value}". Using default: false`
					);
					settings.board_notifications_enabled = DEFAULT_SETTINGS.board_notifications_enabled;
				}
				break;

			case 'font_size':
				// Validate font_size enum
				if (row.value === 'small' || row.value === 'medium' || row.value === 'large') {
					settings.font_size = row.value;
				} else {
					console.warn(
						`Invalid value for font_size: "${row.value}". Using default: medium`
					);
					settings.font_size = DEFAULT_SETTINGS.font_size;
				}
				break;

			case 'chat_layout':
				// Validate chat_layout enum
				if (
					row.value === 'compact' ||
					row.value === 'enlarged' ||
					row.value === 'side-by-side-left' ||
					row.value === 'side-by-side-right'
				) {
					settings.chat_layout = row.value;
				} else {
					console.warn(
						`Invalid value for chat_layout: "${row.value}". Using default: compact`
					);
					settings.chat_layout = DEFAULT_SETTINGS.chat_layout;
				}
				break;

			default:
				console.warn(`Unknown setting name: "${row.name}". Ignoring.`);
		}
	}

	return settings;
};

/**
 * Maps Settings object to database rows for insert/update
 */
export const mapSettingsToDbRows = (
	character_id: number,
	settings: Partial<Settings>
): Array<{ character_id: number; name: string; value: string }> => {
	const rows: Array<{ character_id: number; name: string; value: string }> = [];

	if (settings.chat_notifications_enabled !== undefined) {
		rows.push({
			character_id,
			name: 'chat_notifications_enabled',
			value: settings.chat_notifications_enabled ? 'true' : 'false'
		});
	}

	if (settings.messaging_notifications_enabled !== undefined) {
		rows.push({
			character_id,
			name: 'messaging_notifications_enabled',
			value: settings.messaging_notifications_enabled ? 'true' : 'false'
		});
	}

	if (settings.board_notifications_enabled !== undefined) {
		rows.push({
			character_id,
			name: 'board_notifications_enabled',
			value: settings.board_notifications_enabled ? 'true' : 'false'
		});
	}

	if (settings.font_size !== undefined) {
		rows.push({
			character_id,
			name: 'font_size',
			value: settings.font_size
		});
	}

	if (settings.chat_layout !== undefined) {
		rows.push({
			character_id,
			name: 'chat_layout',
			value: settings.chat_layout
		});
	}

	return rows;
};
