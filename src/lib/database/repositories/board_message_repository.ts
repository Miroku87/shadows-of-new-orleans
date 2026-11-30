// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-02-19
//

import { eq, and, sql, asc } from 'drizzle-orm';
import { database_connection } from '../connection';
import { board_messages, board_threads } from '../schema';
import {
	BOARD_MESSAGE_STATUS,
	type BoardMessage,
	type CreateMessageData,
	type UpdateMessageData
} from '$lib/types/board';

/**
 * Repository for board message CRUD and queries
 */
export class BoardMessageRepository {
	private db: ReturnType<typeof database_connection.getDB>;

	constructor() {
		this.db = database_connection.getDB();
	}

	/**
	 * Find active messages for a thread with pagination (ASC order)
	 */
	async findByThread(
		thread_id: number,
		page = 1,
		per_page = 20
	): Promise<{ messages: BoardMessage[]; total_count: number }> {
		const offset = (page - 1) * per_page;

		const where_clause = and(
			eq(board_messages.thread_id, thread_id),
			sql`${board_messages.status} != ${BOARD_MESSAGE_STATUS.DELETED}`
		);

		const count_result = await this.db
			.select({ count: sql<number>`COUNT(*)` })
			.from(board_messages)
			.where(where_clause);

		const total_count = count_result[0]?.count ?? 0;

		const messages = await this.db
			.select()
			.from(board_messages)
			.where(where_clause)
			.orderBy(asc(board_messages.created_at))
			.limit(per_page)
			.offset(offset);

		return { messages, total_count };
	}

	/**
	 * Find a message by ID
	 */
	async findById(id: number): Promise<BoardMessage | null> {
		const result = await this.db
			.select()
			.from(board_messages)
			.where(eq(board_messages.id, id))
			.limit(1);

		return result[0] ?? null;
	}

	/**
	 * Create a message and update the parent thread's last_message_at
	 */
	async create(data: CreateMessageData): Promise<BoardMessage | null> {
		const now = new Date();

		const message_id = await this.db.transaction(async (tx) => {
			const result = await tx.insert(board_messages).values({
				thread_id: data.thread_id,
				author_character_id: data.author_character_id,
				message_html: data.message_html,
				quoted_message_id: data.quoted_message_id ?? null,
				is_first_message: data.is_first_message ?? false,
				status: BOARD_MESSAGE_STATUS.ACTIVE,
				created_at: now
			});

			const new_message_id = Number(result[0].insertId);

			// Update thread's last_message_at
			await tx
				.update(board_threads)
				.set({ last_message_at: now, updated_at: now })
				.where(eq(board_threads.id, data.thread_id));

			return new_message_id;
		});

		return this.findById(message_id);
	}

	/**
	 * Update a message (sets status to 'edited' and records edited_at)
	 */
	async update(id: number, data: UpdateMessageData): Promise<BoardMessage | null> {
		const now = new Date();
		await this.db
			.update(board_messages)
			.set({
				...data,
				status: BOARD_MESSAGE_STATUS.EDITED,
				edited_at: now
			})
			.where(eq(board_messages.id, id));

		return this.findById(id);
	}

	/**
	 * Soft delete a message (sets status to 'deleted' and records deleted_at)
	 */
	async softDelete(id: number): Promise<void> {
		const now = new Date();
		await this.db
			.update(board_messages)
			.set({
				status: BOARD_MESSAGE_STATUS.DELETED,
				deleted_at: now
			})
			.where(eq(board_messages.id, id));
	}

	/**
	 * Get the first message of a thread
	 */
	async getFirstMessage(thread_id: number): Promise<BoardMessage | null> {
		const result = await this.db
			.select()
			.from(board_messages)
			.where(
				and(
					eq(board_messages.thread_id, thread_id),
					eq(board_messages.is_first_message, true)
				)
			)
			.limit(1);

		return result[0] ?? null;
	}

	/**
	 * Hard delete a message (for testing cleanup)
	 */
	async hardDelete(id: number): Promise<void> {
		await this.db
			.delete(board_messages)
			.where(eq(board_messages.id, id));
	}
}
