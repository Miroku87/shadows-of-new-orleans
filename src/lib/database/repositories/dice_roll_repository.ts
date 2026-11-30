// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { eq } from 'drizzle-orm';
import { database_connection } from '../connection';
import { dice_rolls } from '../schema';
import type { DiceRollStatus } from '$lib/types/chat';
import { DICE_ROLL_STATUS } from '$lib/types/chat';

/**
 * Dice roll repository for database operations
 */
export class DiceRollRepository {
	private db: ReturnType<typeof database_connection.getDB>;

	constructor() {
		this.db = database_connection.getDB();
	}

	/**
	 * Cancel a dice roll (set status to 'canceled')
	 */
	async cancel(id: number): Promise<void> {
		await this.db
			.update(dice_rolls)
			.set({
				status: DICE_ROLL_STATUS.CANCELED
			})
			.where(eq(dice_rolls.id, id));
	}

	/**
	 * Find dice roll by ID
	 */
	async findById(id: number) {
		return this.db.query.dice_rolls.findFirst({
			where: eq(dice_rolls.id, id)
		});
	}

	/**
	 * Find dice rolls by chat message ID
	 */
	async findByChatMessageId(chat_message_id: number) {
		return this.db.select().from(dice_rolls).where(eq(dice_rolls.chat_message_id, chat_message_id));
	}

	/**
	 * Create a dice roll (for testing)
	 * Note: chat_message_id must reference an existing chat message
	 */
	async create(data: {
		chat_message_id: number;
		dice_sides?: number;
		result: number;
	}) {
		const result = await this.db
			.insert(dice_rolls)
			.values({
				chat_message_id: data.chat_message_id,
				dice_sides: data.dice_sides || 20,
				dice_roll_result: data.result,
				ability_skill_modifier: 0,
				ability_skill_name: null,
				ability_level_modifier: null,
				extra_modifier: 0,
				total: data.result,
				status: DICE_ROLL_STATUS.VALID,
				visible_for_players: true,
				created_at: new Date()
			})
			.$returningId();

		if (result.length > 0) {
			return this.findById(result[0].id);
		}

		return null;
	}

	/**
	 * Delete a dice roll (for testing cleanup)
	 */
	async delete(id: number): Promise<void> {
		await this.db.delete(dice_rolls).where(eq(dice_rolls.id, id));
	}
}
