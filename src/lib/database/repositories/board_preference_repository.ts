// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-02-19
//

import { eq, and, inArray } from 'drizzle-orm';
import { database_connection } from '../connection';
import {
	board_user_section_preferences,
	board_user_thread_preferences,
	board_sections,
	board_threads
} from '../schema';
import { BOARD_SECTION_TYPE } from '$lib/types/board';

/**
 * Repository for board notification preferences (section and thread level)
 */
export class BoardPreferenceRepository {
	private db: ReturnType<typeof database_connection.getDB>;

	constructor() {
		this.db = database_connection.getDB();
	}

	// ===== SECTION PREFERENCES =====

	/**
	 * Get notification preference for a character on a section (null = no preference set)
	 */
	async getSectionPreference(character_id: number, section_id: number): Promise<boolean | null> {
		const result = await this.db
			.select({ notifications_enabled: board_user_section_preferences.notifications_enabled })
			.from(board_user_section_preferences)
			.where(
				and(
					eq(board_user_section_preferences.character_id, character_id),
					eq(board_user_section_preferences.section_id, section_id)
				)
			)
			.limit(1);

		if (result.length === 0) {
			return null;
		}

		return result[0].notifications_enabled;
	}

	/**
	 * Set notification preference for a character on a section (upsert)
	 */
	async setSectionPreference(
		character_id: number,
		section_id: number,
		notifications_enabled: boolean
	): Promise<void> {
		const now = new Date();
		const existing = await this.getSectionPreference(character_id, section_id);

		if (existing === null) {
			await this.db.insert(board_user_section_preferences).values({
				character_id,
				section_id,
				notifications_enabled,
				created_at: now,
				updated_at: now
			});
		} else {
			await this.db
				.update(board_user_section_preferences)
				.set({ notifications_enabled, updated_at: now })
				.where(
					and(
						eq(board_user_section_preferences.character_id, character_id),
						eq(board_user_section_preferences.section_id, section_id)
					)
				);
		}
	}

	/**
	 * Get section preferences in bulk for a character
	 */
	async getBulkSectionPreferences(
		character_id: number,
		section_ids: number[]
	): Promise<Map<number, boolean>> {
		if (section_ids.length === 0) {
			return new Map();
		}

		const rows = await this.db
			.select({
				section_id: board_user_section_preferences.section_id,
				notifications_enabled: board_user_section_preferences.notifications_enabled
			})
			.from(board_user_section_preferences)
			.where(
				and(
					eq(board_user_section_preferences.character_id, character_id),
					inArray(board_user_section_preferences.section_id, section_ids)
				)
			);

		const map = new Map<number, boolean>();
		for (const row of rows) {
			map.set(row.section_id, row.notifications_enabled);
		}
		return map;
	}

	/**
	 * Cascade disable notifications: when a macrosection is disabled,
	 * disable all its subsections and all threads in those subsections for the character
	 */
	async cascadeDisableMacrosection(character_id: number, macrosection_id: number): Promise<void> {
		const now = new Date();

		// Find all subsections of this macrosection
		const subsections = await this.db
			.select({ id: board_sections.id })
			.from(board_sections)
			.where(
				and(
					eq(board_sections.parent_id, macrosection_id),
					eq(board_sections.type, BOARD_SECTION_TYPE.SUBSECTION)
				)
			);

		const subsection_ids = subsections.map(s => s.id);
		const all_section_ids = [macrosection_id, ...subsection_ids];

		// Disable notifications for all these sections
		for (const section_id of all_section_ids) {
			await this.setSectionPreference(character_id, section_id, false);
		}

		// Find all threads in these subsections and disable their notifications
		if (subsection_ids.length > 0) {
			const threads = await this.db
				.select({ id: board_threads.id })
				.from(board_threads)
				.where(inArray(board_threads.section_id, subsection_ids));

			for (const thread of threads) {
				await this.setThreadPreference(character_id, thread.id, false);
			}
		}

		// Also disable threads directly in subsections with this macrosection as parent
		// (the threads fetched above cover this)

		// Disable the macrosection preference itself
		await this.setSectionPreference(character_id, macrosection_id, false);

		// Also handle any thread preferences for threads in subsections
		// Already handled above via the subsection loop

		// Handle threads that are in this macrosection's subsections
		// but also need their user thread preferences disabled
		// This is covered by the thread loop above

		// Update all existing thread preferences at once for the character
		if (subsection_ids.length > 0) {
			const thread_ids_in_subsections = await this.db
				.select({ id: board_threads.id })
				.from(board_threads)
				.where(inArray(board_threads.section_id, subsection_ids));

			const thread_ids = thread_ids_in_subsections.map(t => t.id);
			if (thread_ids.length > 0) {
				// Update existing preferences
				await this.db
					.update(board_user_thread_preferences)
					.set({ notifications_enabled: false, updated_at: now })
					.where(
						and(
							eq(board_user_thread_preferences.character_id, character_id),
							inArray(board_user_thread_preferences.thread_id, thread_ids)
						)
					);
			}
		}
	}

	/**
	 * Cascade disable notifications: when a subsection is disabled,
	 * disable all threads in that subsection for the character
	 */
	async cascadeDisableSubsection(character_id: number, subsection_id: number): Promise<void> {
		const now = new Date();

		// Set the subsection preference to disabled
		await this.setSectionPreference(character_id, subsection_id, false);

		// Find all threads in this subsection
		const threads = await this.db
			.select({ id: board_threads.id })
			.from(board_threads)
			.where(eq(board_threads.section_id, subsection_id));

		const thread_ids = threads.map(t => t.id);

		if (thread_ids.length > 0) {
			// Update existing thread preferences to disabled
			await this.db
				.update(board_user_thread_preferences)
				.set({ notifications_enabled: false, updated_at: now })
				.where(
					and(
						eq(board_user_thread_preferences.character_id, character_id),
						inArray(board_user_thread_preferences.thread_id, thread_ids)
					)
				);
		}
	}

	// ===== THREAD PREFERENCES =====

	/**
	 * Get notification preference for a character on a thread (null = no preference set)
	 */
	async getThreadPreference(character_id: number, thread_id: number): Promise<boolean | null> {
		const result = await this.db
			.select({ notifications_enabled: board_user_thread_preferences.notifications_enabled })
			.from(board_user_thread_preferences)
			.where(
				and(
					eq(board_user_thread_preferences.character_id, character_id),
					eq(board_user_thread_preferences.thread_id, thread_id)
				)
			)
			.limit(1);

		if (result.length === 0) {
			return null;
		}

		return result[0].notifications_enabled;
	}

	/**
	 * Set notification preference for a character on a thread (upsert)
	 */
	async setThreadPreference(
		character_id: number,
		thread_id: number,
		notifications_enabled: boolean
	): Promise<void> {
		const now = new Date();
		const existing = await this.getThreadPreference(character_id, thread_id);

		if (existing === null) {
			await this.db.insert(board_user_thread_preferences).values({
				character_id,
				thread_id,
				notifications_enabled,
				created_at: now,
				updated_at: now
			});
		} else {
			await this.db
				.update(board_user_thread_preferences)
				.set({ notifications_enabled, updated_at: now })
				.where(
					and(
						eq(board_user_thread_preferences.character_id, character_id),
						eq(board_user_thread_preferences.thread_id, thread_id)
					)
				);
		}
	}

	/**
	 * Get effective notification status for a thread, resolving the hierarchy:
	 * thread preference > section preference > macrosection preference > default (false)
	 */
	async getEffectiveThreadNotification(
		character_id: number,
		thread_id: number
	): Promise<boolean> {
		// Check thread-level preference first
		const thread_pref = await this.getThreadPreference(character_id, thread_id);
		if (thread_pref !== null) {
			return thread_pref;
		}

		// Get the thread's section
		const thread_rows = await this.db
			.select({ section_id: board_threads.section_id })
			.from(board_threads)
			.where(eq(board_threads.id, thread_id))
			.limit(1);

		if (thread_rows.length === 0) {
			return false;
		}

		const section_id = thread_rows[0].section_id;

		// Check subsection-level preference
		const section_pref = await this.getSectionPreference(character_id, section_id);
		if (section_pref !== null) {
			return section_pref;
		}

		// Get the subsection's parent macrosection
		const section_rows = await this.db
			.select({ parent_id: board_sections.parent_id })
			.from(board_sections)
			.where(eq(board_sections.id, section_id))
			.limit(1);

		if (section_rows.length === 0 || !section_rows[0].parent_id) {
			return false;
		}

		// Check macrosection-level preference
		const macro_pref = await this.getSectionPreference(character_id, section_rows[0].parent_id);
		if (macro_pref !== null) {
			return macro_pref;
		}

		// Default: false
		return false;
	}

	/**
	 * Delete all preferences for a section (for cleanup in tests)
	 */
	async deleteSectionPreferences(section_id: number): Promise<void> {
		await this.db
			.delete(board_user_section_preferences)
			.where(eq(board_user_section_preferences.section_id, section_id));
	}

	/**
	 * Delete all preferences for a thread (for cleanup in tests)
	 */
	async deleteThreadPreferences(thread_id: number): Promise<void> {
		await this.db
			.delete(board_user_thread_preferences)
			.where(eq(board_user_thread_preferences.thread_id, thread_id));
	}
}
