// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-02-19
//

import { eq, and, or, like, sql, desc, asc, inArray } from 'drizzle-orm';
import { database_connection } from '../connection';
import {
	board_threads,
	board_thread_allowed_characters,
	board_messages,
	characters
} from '../schema';
import {
	BOARD_THREAD_STATUS,
	BOARD_MESSAGE_STATUS,
	type BoardThread,
	type CreateThreadData,
	type UpdateThreadData,
	type FindThreadsOptions
} from '$lib/types/board';

/**
 * Repository for board thread CRUD, search, and allowed character operations
 */
export class BoardThreadRepository {
	private db: ReturnType<typeof database_connection.getDB>;

	constructor() {
		this.db = database_connection.getDB();
	}

	/**
	 * Find threads in a section with pagination, optional search, and pinned-first ordering
	 */
	async findBySection(
		section_id: number,
		options: FindThreadsOptions
	): Promise<{ threads: BoardThread[]; total_count: number }> {
		const { page, per_page, search, pinned_only } = options;
		const offset = (page - 1) * per_page;

		const conditions = [
			eq(board_threads.section_id, section_id),
			eq(board_threads.status, BOARD_THREAD_STATUS.ACTIVE)
		];

		if (pinned_only) {
			conditions.push(eq(board_threads.is_pinned, true));
		}

		if (search) {
			const search_pattern = `%${search}%`;
			// Search in thread title, author name, or message content
			const matching_thread_ids_by_author = this.db
				.select({ thread_id: board_threads.id })
				.from(board_threads)
				.innerJoin(characters, eq(board_threads.author_character_id, characters.id))
				.where(like(characters.name, search_pattern));

			const matching_thread_ids_by_message = this.db
				.select({ thread_id: board_messages.thread_id })
				.from(board_messages)
				.where(
					and(
						eq(board_messages.status, BOARD_MESSAGE_STATUS.ACTIVE),
						like(board_messages.message_html, search_pattern)
					)
				);

			conditions.push(
				or(
					like(board_threads.title, search_pattern),
					inArray(board_threads.id, matching_thread_ids_by_author),
					inArray(board_threads.id, matching_thread_ids_by_message)
				)!
			);
		}

		const where_clause = and(...conditions);

		// Get total count
		const count_result = await this.db
			.select({ count: sql<number>`COUNT(*)` })
			.from(board_threads)
			.where(where_clause);

		const total_count = count_result[0]?.count ?? 0;

		// Get paginated threads: pinned first (by pin_order), then by last_message_at desc
		const threads = await this.db
			.select()
			.from(board_threads)
			.where(where_clause)
			.orderBy(
				desc(board_threads.is_pinned),
				asc(board_threads.pin_order),
				desc(board_threads.last_message_at)
			)
			.limit(per_page)
			.offset(offset);

		return { threads, total_count };
	}

	/**
	 * Find a thread by ID
	 */
	async findById(id: number): Promise<BoardThread | null> {
		const result = await this.db
			.select()
			.from(board_threads)
			.where(eq(board_threads.id, id))
			.limit(1);

		return result[0] ?? null;
	}

	/**
	 * Create a thread with its first message in a transaction
	 */
	async create(data: CreateThreadData): Promise<BoardThread | null> {
		const now = new Date();

		const thread_id = await this.db.transaction(async (tx) => {
			// Determine pin_order if pinned
			let pin_order: number | null = null;
			if (data.is_pinned) {
				const max_result = await tx
					.select({ max_order: sql<number>`COALESCE(MAX(${board_threads.pin_order}), -1)` })
					.from(board_threads)
					.where(
						and(
							eq(board_threads.section_id, data.section_id),
							eq(board_threads.is_pinned, true)
						)
					);
				pin_order = (max_result[0]?.max_order ?? -1) + 1;
			}

			// Insert thread
			const thread_result = await tx.insert(board_threads).values({
				section_id: data.section_id,
				author_character_id: data.author_character_id,
				title: data.title,
				is_pinned: data.is_pinned ?? false,
				pin_order,
				status: BOARD_THREAD_STATUS.ACTIVE,
				created_at: now,
				updated_at: now,
				last_message_at: now
			});

			const new_thread_id = Number(thread_result[0].insertId);

			// Insert first message
			await tx.insert(board_messages).values({
				thread_id: new_thread_id,
				author_character_id: data.author_character_id,
				message_html: data.message_html,
				is_first_message: true,
				status: BOARD_MESSAGE_STATUS.ACTIVE,
				created_at: now
			});

			return new_thread_id;
		});

		return this.findById(thread_id);
	}

	/**
	 * Update a thread
	 */
	async update(id: number, data: UpdateThreadData): Promise<BoardThread | null> {
		const now = new Date();
		await this.db
			.update(board_threads)
			.set({ ...data, updated_at: now })
			.where(eq(board_threads.id, id));

		return this.findById(id);
	}

	/**
	 * Soft delete a thread (sets status to 'deleted')
	 */
	async softDelete(id: number): Promise<void> {
		const now = new Date();
		await this.db
			.update(board_threads)
			.set({ status: BOARD_THREAD_STATUS.DELETED, updated_at: now })
			.where(eq(board_threads.id, id));
	}

	/**
	 * Update the pin_order of pinned threads based on the given array of IDs
	 */
	async updatePinnedOrder(section_id: number, thread_ids: number[]): Promise<void> {
		for (let i = 0; i < thread_ids.length; i++) {
			await this.db
				.update(board_threads)
				.set({ pin_order: i, updated_at: new Date() })
				.where(
					and(
						eq(board_threads.id, thread_ids[i]),
						eq(board_threads.section_id, section_id),
						eq(board_threads.is_pinned, true)
					)
				);
		}
	}

	/**
	 * Get allowed character IDs for a thread (empty array means visible to all section members)
	 */
	async getAllowedCharacters(thread_id: number): Promise<number[]> {
		const rows = await this.db
			.select({ character_id: board_thread_allowed_characters.character_id })
			.from(board_thread_allowed_characters)
			.where(eq(board_thread_allowed_characters.thread_id, thread_id));

		return rows.map(r => r.character_id);
	}

	/**
	 * Replace all allowed characters for a thread (empty array = visible to all section members)
	 */
	async setAllowedCharacters(thread_id: number, character_ids: number[]): Promise<void> {
		await this.db
			.delete(board_thread_allowed_characters)
			.where(eq(board_thread_allowed_characters.thread_id, thread_id));

		if (character_ids.length === 0) {
			return;
		}

		const now = new Date();
		const values = character_ids.map(character_id => ({
			thread_id,
			character_id,
			created_at: now
		}));

		await this.db.insert(board_thread_allowed_characters).values(values);
	}

	/**
	 * Count active threads in a section
	 */
	async countBySection(section_id: number): Promise<number> {
		const result = await this.db
			.select({ count: sql<number>`COUNT(*)` })
			.from(board_threads)
			.where(
				and(
					eq(board_threads.section_id, section_id),
					eq(board_threads.status, BOARD_THREAD_STATUS.ACTIVE)
				)
			);

		return result[0]?.count ?? 0;
	}

	/**
	 * Hard delete a thread (for testing cleanup)
	 */
	async hardDelete(id: number): Promise<void> {
		await this.db
			.delete(board_threads)
			.where(eq(board_threads.id, id));
	}
}
