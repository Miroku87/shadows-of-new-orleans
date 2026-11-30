import { json, error } from '@sveltejs/kit';
import { SettingsRepository } from '$lib/database';
import type { RequestHandler } from './$types';
import type { Settings } from '$lib/types/settings';

/**
 * Updates user settings
 */
export const PUT: RequestHandler = async ({ request, locals }) => {
	// Check authentication
	if (!locals.user || !locals.session) {
		return error(401, 'Non autorizzato');
	}

	try {
		// Parse request body
		const body: Partial<Settings> = await request.json();

		// Validate input
		if (body.font_size && !['small', 'medium', 'large'].includes(body.font_size)) {
			return error(400, 'Dimensione carattere non valida');
		}

		if (body.chat_layout && !['compact', 'enlarged', 'side-by-side-left', 'side-by-side-right'].includes(body.chat_layout)) {
			return error(400, 'Layout chat non valido');
		}

		if (body.chat_notifications_enabled !== undefined && typeof body.chat_notifications_enabled !== 'boolean') {
			return error(400, 'Notifiche chat deve essere un booleano');
		}

		if (body.messaging_notifications_enabled !== undefined && typeof body.messaging_notifications_enabled !== 'boolean') {
			return error(400, 'Notifiche messaggi deve essere un booleano');
		}

		if (body.board_notifications_enabled !== undefined && typeof body.board_notifications_enabled !== 'boolean') {
			return error(400, 'Notifiche bacheca deve essere un booleano');
		}

		const settings_repo = new SettingsRepository();

		// Update settings
		await settings_repo.updateSettings(locals.user.id, body);

		// Get updated settings (with defaults applied)
		const updated_settings = await settings_repo.getSettingsByCharacterId(locals.user.id);

		return json(updated_settings);
	} catch (err) {
		console.error('Error updating settings:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};

/**
 * Resets user settings to defaults
 */
export const DELETE: RequestHandler = async ({ locals }) => {
	// Check authentication
	if (!locals.user || !locals.session) {
		return error(401, 'Non autorizzato');
	}

	try {
		const settings_repo = new SettingsRepository();

		// Reset settings
		await settings_repo.resetSettings(locals.user.id);

		// Get default settings
		const default_settings = await settings_repo.getSettingsByCharacterId(locals.user.id);

		return json(default_settings);
	} catch (err) {
		console.error('Error resetting settings:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
