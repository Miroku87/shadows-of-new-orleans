// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-02-19
//

import { eq, and, sql, inArray } from 'drizzle-orm';
import { database_connection } from '../connection';
import {
	board_message_read_status,
	board_messages,
	board_threads,
	board_sections,
	board_thread_allowed_characters
} from '../schema';
import { BOARD_MESSAGE_STATUS, BOARD_THREAD_STATUS, BOARD_SECTION_TYPE } from '$lib/types/board';

/**
 * Repository for board message read/unread status tracking
 */
export class BoardReadStatusRepository {
	private db: ReturnType<typeof database_connection.getDB>;

	constructor() {
		this.db = database_connection.getDB();
	}

	/**
	 * Mark a single message as read for a character
	 */
	async markMessageRead(character_id: number, message_id: number, thread_id: number): Promise<void> {
		const now = new Date();

		// Check if already marked as read
		const existing = await this.db
			.select({ id: board_message_read_status.id })
			.from(board_message_read_status)
			.where(
				and(
					eq(board_message_read_status.character_id, character_id),
					eq(board_message_read_status.message_id, message_id)
				)
			)
			.limit(1);

		if (existing.length > 0) {
			return;
		}

		await this.db.insert(board_message_read_status).values({
			character_id,
			message_id,
			thread_id,
			read_at: now,
			created_at: now
		});
	}

	/**
	 * Mark all active messages in a thread as read for a character
	 */
	async markThreadRead(character_id: number, thread_id: number): Promise<void> {
		const now = new Date();

		// Find all active messages in the thread that are NOT already read by this character
		const unread_messages = await this.db
			.select({ id: board_messages.id })
			.from(board_messages)
			.leftJoin(
				board_message_read_status,
				and(
					eq(board_message_read_status.message_id, board_messages.id),
					eq(board_message_read_status.character_id, character_id)
				)
			)
			.where(
				and(
					eq(board_messages.thread_id, thread_id),
					sql`${board_messages.status} != ${BOARD_MESSAGE_STATUS.DELETED}`,
					sql`${board_message_read_status.id} IS NULL`
				)
			);

		if (unread_messages.length === 0) {
			return;
		}

		const values = unread_messages.map(msg => ({
			character_id,
			message_id: msg.id,
			thread_id,
			read_at: now,
			created_at: now
		}));

		await this.db.insert(board_message_read_status).values(values);
	}

	/**
	 * Mark a thread as unread for a character (removes all read status entries for the thread)
	 */
	async markThreadUnread(character_id: number, thread_id: number): Promise<void> {
		await this.db
			.delete(board_message_read_status)
			.where(
				and(
					eq(board_message_read_status.character_id, character_id),
					eq(board_message_read_status.thread_id, thread_id)
				)
			);
	}

	/**
	 * Build a SQL condition that excludes messages belonging to threads the character
	 * cannot view. A thread is restricted when it has at least one allowed-character row;
	 * in that case the character must appear among the allowed characters.
	 * Privileged users (master/admin) bypass the restriction entirely.
	 */
	private buildThreadVisibilityCondition(character_id: number, is_privileged: boolean) {
		if (is_privileged) {
			return undefined;
		}

		return sql`(
			NOT EXISTS (
				SELECT 1 FROM ${board_thread_allowed_characters} AS tac
				WHERE tac.thread_id = ${board_threads.id}
			)
			OR EXISTS (
				SELECT 1 FROM ${board_thread_allowed_characters} AS tac
				WHERE tac.thread_id = ${board_threads.id}
				AND tac.character_id = ${character_id}
			)
		)`;
	}

	/**
	 * Get unread message count for a character in a specific thread
	 */
	async getUnreadCountForThread(character_id: number, thread_id: number): Promise<number> {
		// Count active (non-deleted) messages that have no read status entry
		const result = await this.db
			.select({ count: sql<number>`COUNT(*)` })
			.from(board_messages)
			.leftJoin(
				board_message_read_status,
				and(
					eq(board_message_read_status.message_id, board_messages.id),
					eq(board_message_read_status.character_id, character_id)
				)
			)
			.where(
				and(
					eq(board_messages.thread_id, thread_id),
					sql`${board_messages.status} != ${BOARD_MESSAGE_STATUS.DELETED}`,
					sql`${board_message_read_status.id} IS NULL`
				)
			);

		return result[0]?.count ?? 0;
	}

	/**
	 * Get bulk unread counts for multiple threads at once
	 */
	async getBulkThreadUnreadCounts(
		character_id: number,
		thread_ids: number[]
	): Promise<Map<number, number>> {
		if (thread_ids.length === 0) {
			return new Map();
		}

		const results = await this.db
			.select({
				thread_id: board_messages.thread_id,
				count: sql<number>`COUNT(*)`
			})
			.from(board_messages)
			.leftJoin(
				board_message_read_status,
				and(
					eq(board_message_read_status.message_id, board_messages.id),
					eq(board_message_read_status.character_id, character_id)
				)
			)
			.where(
				and(
					inArray(board_messages.thread_id, thread_ids),
					sql`${board_messages.status} != ${BOARD_MESSAGE_STATUS.DELETED}`,
					sql`${board_message_read_status.id} IS NULL`
				)
			)
			.groupBy(board_messages.thread_id);

		const map = new Map<number, number>();
		for (const row of results) {
			map.set(row.thread_id, row.count);
		}
		return map;
	}

	/**
	 * Get unread message count for a character in a subsection (across all active threads).
	 * Excludes threads the character cannot view unless the character is privileged (master/admin).
	 */
	async getUnreadCountForSection(
		character_id: number,
		section_id: number,
		is_privileged: boolean = false
	): Promise<number> {
		const result = await this.db
			.select({ count: sql<number>`COUNT(*)` })
			.from(board_messages)
			.innerJoin(board_threads, eq(board_messages.thread_id, board_threads.id))
			.leftJoin(
				board_message_read_status,
				and(
					eq(board_message_read_status.message_id, board_messages.id),
					eq(board_message_read_status.character_id, character_id)
				)
			)
			.where(
				and(
					eq(board_threads.section_id, section_id),
					eq(board_threads.status, BOARD_THREAD_STATUS.ACTIVE),
					sql`${board_messages.status} != ${BOARD_MESSAGE_STATUS.DELETED}`,
					sql`${board_message_read_status.id} IS NULL`,
					this.buildThreadVisibilityCondition(character_id, is_privileged)
				)
			);

		return result[0]?.count ?? 0;
	}

	/**
	 * Get unread message count for a character in a macrosection (across all subsections and threads).
	 * Excludes threads the character cannot view unless the character is privileged (master/admin).
	 */
	async getUnreadCountForMacrosection(
		character_id: number,
		macrosection_id: number,
		is_privileged: boolean = false
	): Promise<number> {
		// Find all subsection IDs for this macrosection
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

		if (subsection_ids.length === 0) {
			return 0;
		}

		const result = await this.db
			.select({ count: sql<number>`COUNT(*)` })
			.from(board_messages)
			.innerJoin(board_threads, eq(board_messages.thread_id, board_threads.id))
			.leftJoin(
				board_message_read_status,
				and(
					eq(board_message_read_status.message_id, board_messages.id),
					eq(board_message_read_status.character_id, character_id)
				)
			)
			.where(
				and(
					inArray(board_threads.section_id, subsection_ids),
					eq(board_threads.status, BOARD_THREAD_STATUS.ACTIVE),
					sql`${board_messages.status} != ${BOARD_MESSAGE_STATUS.DELETED}`,
					sql`${board_message_read_status.id} IS NULL`,
					this.buildThreadVisibilityCondition(character_id, is_privileged)
				)
			);

		return result[0]?.count ?? 0;
	}

	/**
	 * Get total unread message count across all board threads for a character.
	 * Excludes threads the character cannot view unless the character is privileged (master/admin).
	 */
	async getTotalUnreadCount(character_id: number, is_privileged: boolean = false): Promise<number> {
		const result = await this.db
			.select({ count: sql<number>`COUNT(*)` })
			.from(board_messages)
			.innerJoin(board_threads, eq(board_messages.thread_id, board_threads.id))
			.leftJoin(
				board_message_read_status,
				and(
					eq(board_message_read_status.message_id, board_messages.id),
					eq(board_message_read_status.character_id, character_id)
				)
			)
			.where(
				and(
					eq(board_threads.status, BOARD_THREAD_STATUS.ACTIVE),
					sql`${board_messages.status} != ${BOARD_MESSAGE_STATUS.DELETED}`,
					sql`${board_message_read_status.id} IS NULL`,
					this.buildThreadVisibilityCondition(character_id, is_privileged)
				)
			);

		return result[0]?.count ?? 0;
	}

	/**
	 * Mark all messages in all active threads of a section as read for a character.
	 * For macrosections, also marks all subsection threads.
	 */
	async markSectionRead(character_id: number, section_id: number): Promise<void> {
		const now = new Date();
		const section_ids = await this.resolveSectionIds(section_id);

		// Find all unread active messages across all threads in the section(s)
		const unread_messages = await this.db
			.select({
				id: board_messages.id,
				thread_id: board_messages.thread_id
			})
			.from(board_messages)
			.innerJoin(board_threads, eq(board_messages.thread_id, board_threads.id))
			.leftJoin(
				board_message_read_status,
				and(
					eq(board_message_read_status.message_id, board_messages.id),
					eq(board_message_read_status.character_id, character_id)
				)
			)
			.where(
				and(
					inArray(board_threads.section_id, section_ids),
					eq(board_threads.status, BOARD_THREAD_STATUS.ACTIVE),
					sql`${board_messages.status} != ${BOARD_MESSAGE_STATUS.DELETED}`,
					sql`${board_message_read_status.id} IS NULL`
				)
			);

		if (unread_messages.length === 0) {
			return;
		}

		const values = unread_messages.map(msg => ({
			character_id,
			message_id: msg.id,
			thread_id: msg.thread_id,
			read_at: now,
			created_at: now
		}));

		await this.db.insert(board_message_read_status).values(values);
	}

	/**
	 * Mark all messages in all active threads of a section as unread for a character.
	 * For macrosections, also marks all subsection threads.
	 */
	async markSectionUnread(character_id: number, section_id: number): Promise<void> {
		const section_ids = await this.resolveSectionIds(section_id);

		// Get all active thread IDs in the section(s)
		const threads = await this.db
			.select({ id: board_threads.id })
			.from(board_threads)
			.where(
				and(
					inArray(board_threads.section_id, section_ids),
					eq(board_threads.status, BOARD_THREAD_STATUS.ACTIVE)
				)
			);

		const thread_ids = threads.map(t => t.id);
		if (thread_ids.length === 0) {
			return;
		}

		await this.db
			.delete(board_message_read_status)
			.where(
				and(
					eq(board_message_read_status.character_id, character_id),
					inArray(board_message_read_status.thread_id, thread_ids)
				)
			);
	}

	/**
	 * Resolve a section ID to all relevant section IDs (itself + subsections if macrosection)
	 */
	private async resolveSectionIds(section_id: number): Promise<number[]> {
		const subsections = await this.db
			.select({ id: board_sections.id })
			.from(board_sections)
			.where(
				and(
					eq(board_sections.parent_id, section_id),
					eq(board_sections.type, BOARD_SECTION_TYPE.SUBSECTION)
				)
			);

		if (subsections.length > 0) {
			return subsections.map(s => s.id);
		}

		return [section_id];
	}

	/**
	 * Delete all read status entries for a thread (for cleanup in tests)
	 */
	async deleteByThread(thread_id: number): Promise<void> {
		await this.db
			.delete(board_message_read_status)
			.where(eq(board_message_read_status.thread_id, thread_id));
	}
}
