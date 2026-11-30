// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { eq, and, sql } from 'drizzle-orm';
import { database_connection } from '../connection';
import { characters_settings, characters } from '../schema';
import { mapDbRowsToSettings, mapSettingsToDbRows } from '../mappers/settings_mapper';
import type { Settings } from '$lib/types/settings';

/**
 * Settings repository for character settings operations
 */
export class SettingsRepository {
	private db: ReturnType<typeof database_connection.getDB>;

	constructor() {
		this.db = database_connection.getDB();
	}

	/**
	 * Get all settings for a character (with defaults for missing values)
	 */
	async getSettingsByCharacterId(character_id: number): Promise<Settings> {
		const rows = await this.db
			.select()
			.from(characters_settings)
			.where(eq(characters_settings.character_id, character_id));

		return mapDbRowsToSettings(rows);
	}

	/**
	 * Update settings for a character (upsert: insert or update if exists)
	 */
	async updateSettings(character_id: number, settings: Partial<Settings>): Promise<void> {
		// Verify character exists
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.id, character_id),
			columns: { id: true }
		});

		if (!character) {
			throw new Error('Character not found');
		}

		const rows = mapSettingsToDbRows(character_id, settings);

		if (rows.length === 0) {
			return; // Nothing to update
		}

		await this.db.transaction(async (tx) => {
			for (const row of rows) {
				// MySQL upsert using ON DUPLICATE KEY UPDATE
				await tx.execute(
					sql`
						INSERT INTO characters_settings (character_id, name, value)
						VALUES (${row.character_id}, ${row.name}, ${row.value})
						ON DUPLICATE KEY UPDATE value = VALUES(value)
					`
				);
			}
		});
	}

	/**
	 * Delete all settings for a character (reset to defaults)
	 */
	async resetSettings(character_id: number): Promise<void> {
		// Verify character exists
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.id, character_id),
			columns: { id: true }
		});

		if (!character) {
			throw new Error('Character not found');
		}

		await this.db
			.delete(characters_settings)
			.where(eq(characters_settings.character_id, character_id));
	}
}
