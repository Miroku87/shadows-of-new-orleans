// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { eq, and, desc, asc, lt, gte, sql } from 'drizzle-orm';
import { database_connection } from '../connection';
import {
	chat_messages,
	dice_rolls,
	item_usages,
	whisper_recipients,
	characters,
	abilities,
	character_abilities,
	character_items
} from '../schema';
import type { MessageStatus, CreateChatMessageData } from '$lib/types/chat';
import { MESSAGE_STATUS, DICE_ROLL_STATUS } from '$lib/types/chat';

/**
 * Chat message repository for database operations
 */
export class ChatMessageRepository {
	private db: ReturnType<typeof database_connection.getDB>;

	constructor() {
		this.db = database_connection.getDB();
	}

	/**
	 * Find messages by location with pagination and history limit
	 */
	async findByLocationPaginated(
		location_id: number,
		limit: number,
		before_id?: number,
		history_hours?: number
	) {
		let query = this.db
			.select()
			.from(chat_messages)
			.where(
				and(
					eq(chat_messages.location_id, location_id),
					eq(chat_messages.status, 'active' as MessageStatus)
				)
			)
			.orderBy(desc(chat_messages.created_at))
			.limit(limit);

		// Apply before_id filter for pagination
		if (before_id) {
			const before_message = await this.db.query.chat_messages.findFirst({
				where: eq(chat_messages.id, before_id)
			});

			if (before_message) {
				query = this.db
					.select()
					.from(chat_messages)
					.where(
						and(
							eq(chat_messages.location_id, location_id),
							eq(chat_messages.status, 'active' as MessageStatus),
							lt(chat_messages.created_at, before_message.created_at)
						)
					)
					.orderBy(desc(chat_messages.created_at))
					.limit(limit);
			}
		}

		// Apply history_hours filter
		if (history_hours && !before_id) {
			const cutoff = new Date();
			cutoff.setHours(cutoff.getHours() - history_hours);

			query = this.db
				.select()
				.from(chat_messages)
				.where(
					and(
						eq(chat_messages.location_id, location_id),
						eq(chat_messages.status, 'active' as MessageStatus),
						gte(chat_messages.created_at, cutoff)
					)
				)
				.orderBy(desc(chat_messages.created_at))
				.limit(limit);
		}

		const messages = await query;

		return this.enrichMessages(messages);
	}

	/**
	 * Enrich raw chat message rows with character, dice rolls, item usages and
	 * whisper recipients. Shared by all message-fetching methods.
	 */
	private async enrichMessages(messages: (typeof chat_messages.$inferSelect)[]) {
		return Promise.all(
			messages.map(async (message) => {
				// Get character info
				const character = await this.db.query.characters.findFirst({
					where: eq(characters.id, message.character_id),
					columns: {
						id: true,
						name: true,
						profile_thumbnail: true
					}
				});

				// Get dice rolls
				const rolls = await this.db
					.select({
						id: dice_rolls.id,
						chat_message_id: dice_rolls.chat_message_id,
						ability_id: dice_rolls.ability_id,
						dice_sides: dice_rolls.dice_sides,
						dice_roll_result: dice_rolls.dice_roll_result,
						ability_skill_modifier: dice_rolls.ability_skill_modifier,
						ability_skill_name: dice_rolls.ability_skill_name,
						ability_level_modifier: dice_rolls.ability_level_modifier,
						extra_modifier: dice_rolls.extra_modifier,
						total: dice_rolls.total,
						status: dice_rolls.status,
						visible_for_players: dice_rolls.visible_for_players,
						created_at: dice_rolls.created_at,
						ability_name: abilities.name,
						ability_type: abilities.type,
						ability_use_type: abilities.use_type,
						ability_level: character_abilities.level
					})
					.from(dice_rolls)
					.leftJoin(abilities, eq(dice_rolls.ability_id, abilities.id))
					.leftJoin(
						character_abilities,
						and(
							eq(character_abilities.character_id, message.character_id),
							eq(character_abilities.ability_id, dice_rolls.ability_id)
						)
					)
					.where(eq(dice_rolls.chat_message_id, message.id));

				// Get item usages
				const items = await this.db
					.select()
					.from(item_usages)
					.where(eq(item_usages.chat_message_id, message.id));

				// Get whisper recipients
				const recipients = await this.db
					.select({
						id: whisper_recipients.id,
						chat_message_id: whisper_recipients.chat_message_id,
						recipient_character_id: whisper_recipients.recipient_character_id,
						is_master_group: whisper_recipients.is_master_group,
						created_at: whisper_recipients.created_at,
						recipient_name: characters.name
					})
					.from(whisper_recipients)
					.leftJoin(characters, eq(whisper_recipients.recipient_character_id, characters.id))
					.where(eq(whisper_recipients.chat_message_id, message.id));

				return {
					...message,
					character: character || undefined,
					dice_rolls: rolls.map((r) => ({
						id: r.id,
						chat_message_id: r.chat_message_id,
						ability_id: r.ability_id,
						dice_sides: r.dice_sides,
						dice_roll_result: r.dice_roll_result,
						ability_skill_modifier: r.ability_skill_modifier,
						ability_skill_name: r.ability_skill_name,
						ability_level_modifier: r.ability_level_modifier,
						extra_modifier: r.extra_modifier,
						total: r.total,
						status: r.status,
						visible_for_players: r.visible_for_players,
						created_at: r.created_at,
						ability: r.ability_id
							? {
									id: r.ability_id,
									name: r.ability_name!,
									type: r.ability_type!,
									use_type: r.ability_use_type!,
									level: r.ability_level ?? 1
								}
							: undefined
					})),
					item_usages: items,
					whisper_recipients: recipients.map((r) => ({
						id: r.id,
						chat_message_id: r.chat_message_id,
						recipient_character_id: r.recipient_character_id,
						is_master_group: r.is_master_group,
						created_at: r.created_at,
						recipient: r.is_master_group
							? {
									id: 0,
									name: 'Master'
								}
							: r.recipient_character_id && r.recipient_name
								? {
										id: r.recipient_character_id,
										name: r.recipient_name
									}
								: undefined
					}))
				};
			})
		);
	}

	/**
	 * Find every active message ever sent in a location, oldest first, with no
	 * pagination or history window. Intended for the admin "load full history"
	 * action. Can be heavy on large locations.
	 */
	async findAllByLocation(location_id: number) {
		const messages = await this.db
			.select()
			.from(chat_messages)
			.where(
				and(
					eq(chat_messages.location_id, location_id),
					eq(chat_messages.status, 'active' as MessageStatus)
				)
			)
			.orderBy(desc(chat_messages.created_at));

		return this.enrichMessages(messages);
	}

	/**
	 * Create a new chat message with relations in a transaction
	 */
	async create(data: CreateChatMessageData) {
		const now = new Date();

		return await this.db.transaction(async (tx) => {
			// Insert chat message
			const message_result = await tx.insert(chat_messages).values({
				location_id: data.location_id,
				character_id: data.character_id,
				message_type: data.message_type,
				message: data.message,
				character_tag: data.character_tag || null,
				message_tag: data.message_tag || null,
				status: MESSAGE_STATUS.ACTIVE,
				created_at: now
			});

			const message_id = Number(message_result[0].insertId);

			// Insert dice rolls if any
			if (data.dice_rolls && data.dice_rolls.length > 0) {
				await tx.insert(dice_rolls).values(
					data.dice_rolls.map((roll) => ({
						chat_message_id: message_id,
						ability_id: roll.ability_id,
						dice_sides: roll.dice_sides,
						dice_roll_result: roll.dice_roll_result,
						ability_skill_modifier: roll.ability_skill_modifier,
						ability_skill_name: roll.ability_skill_name,
						ability_level_modifier: roll.ability_level_modifier,
						extra_modifier: roll.extra_modifier,
						total: roll.total,
						status: DICE_ROLL_STATUS.VALID,
						visible_for_players: roll.visible_for_players,
						created_at: now
					}))
				);
			}

			// Insert item usages if any
			if (data.item_usages && data.item_usages.length > 0) {
				await tx.insert(item_usages).values(
					data.item_usages.map((usage) => ({
						chat_message_id: message_id,
						character_item_id: usage.character_item_id,
						item_name: usage.item_name,
						quantity_used: usage.quantity_used,
						created_at: now
					}))
				);

				// Update character_items quantity for consumable items
				for (const usage of data.item_usages) {
					if (usage.character_item_id) {
						await tx
							.update(character_items)
							.set({
								quantity: sql`${character_items.quantity} - ${usage.quantity_used}`
							})
							.where(eq(character_items.id, usage.character_item_id));
					}
				}
			}

			// Insert whisper recipients if any
			if (data.whisper_recipients && data.whisper_recipients.length > 0) {
				await tx.insert(whisper_recipients).values(
					data.whisper_recipients.map((recipient) => ({
						chat_message_id: message_id,
						recipient_character_id: recipient.recipient_character_id,
						is_master_group: recipient.is_master_group,
						created_at: now
					}))
				);
			}

			// Fetch the complete message with relations by ID
			return await this.enrichMessageById(tx, message_id);
		});
	}

	/**
	 * Soft delete a message (set status to 'deleted')
	 */
	async softDelete(id: number): Promise<void> {
		await this.db
			.update(chat_messages)
			.set({
				status: MESSAGE_STATUS.DELETED
			})
			.where(eq(chat_messages.id, id));
	}

	/**
	 * Find messages for export (no pagination, within time range)
	 */
	async findForExport(location_id: number, start_time: Date, end_time?: Date) {
		let conditions = [
			eq(chat_messages.location_id, location_id),
			eq(chat_messages.status, 'active' as MessageStatus),
			gte(chat_messages.created_at, start_time)
		];

		if (end_time) {
			conditions.push(lt(chat_messages.created_at, end_time));
		}

		const messages = await this.db
			.select()
			.from(chat_messages)
			.where(and(...conditions))
			.orderBy(chat_messages.created_at);

		// Enrich with relations (same as findByLocationPaginated)
		return await Promise.all(
			messages.map(async (message) => {
				const character = await this.db.query.characters.findFirst({
					where: eq(characters.id, message.character_id),
					columns: {
						id: true,
						name: true,
						profile_thumbnail: true
					}
				});

				const rolls = await this.db
					.select({
						id: dice_rolls.id,
						chat_message_id: dice_rolls.chat_message_id,
						ability_id: dice_rolls.ability_id,
						dice_sides: dice_rolls.dice_sides,
						dice_roll_result: dice_rolls.dice_roll_result,
						ability_skill_modifier: dice_rolls.ability_skill_modifier,
						ability_skill_name: dice_rolls.ability_skill_name,
						ability_level_modifier: dice_rolls.ability_level_modifier,
						extra_modifier: dice_rolls.extra_modifier,
						total: dice_rolls.total,
						status: dice_rolls.status,
						visible_for_players: dice_rolls.visible_for_players,
						created_at: dice_rolls.created_at,
						ability_name: abilities.name,
						ability_type: abilities.type,
						ability_use_type: abilities.use_type,
						ability_level: character_abilities.level
					})
					.from(dice_rolls)
					.leftJoin(abilities, eq(dice_rolls.ability_id, abilities.id))
					.leftJoin(
						character_abilities,
						and(
							eq(character_abilities.character_id, message.character_id),
							eq(character_abilities.ability_id, dice_rolls.ability_id)
						)
					)
					.where(eq(dice_rolls.chat_message_id, message.id));

				const items = await this.db
					.select()
					.from(item_usages)
					.where(eq(item_usages.chat_message_id, message.id));

				const recipients = await this.db
					.select({
						id: whisper_recipients.id,
						chat_message_id: whisper_recipients.chat_message_id,
						recipient_character_id: whisper_recipients.recipient_character_id,
						is_master_group: whisper_recipients.is_master_group,
						created_at: whisper_recipients.created_at,
						recipient_name: characters.name
					})
					.from(whisper_recipients)
					.leftJoin(characters, eq(whisper_recipients.recipient_character_id, characters.id))
					.where(eq(whisper_recipients.chat_message_id, message.id));

				return {
					...message,
					character: character || undefined,
					dice_rolls: rolls.map((r) => ({
						id: r.id,
						chat_message_id: r.chat_message_id,
						ability_id: r.ability_id,
						dice_sides: r.dice_sides,
						dice_roll_result: r.dice_roll_result,
						ability_skill_modifier: r.ability_skill_modifier,
						ability_skill_name: r.ability_skill_name,
						ability_level_modifier: r.ability_level_modifier,
						extra_modifier: r.extra_modifier,
						total: r.total,
						status: r.status,
						visible_for_players: r.visible_for_players,
						created_at: r.created_at,
						ability: r.ability_id
							? {
									id: r.ability_id,
									name: r.ability_name!,
									type: r.ability_type!,
									use_type: r.ability_use_type!,
									level: r.ability_level ?? 1
								}
							: undefined
					})),
					item_usages: items,
					whisper_recipients: recipients.map((r) => ({
						id: r.id,
						chat_message_id: r.chat_message_id,
						recipient_character_id: r.recipient_character_id,
						is_master_group: r.is_master_group,
						created_at: r.created_at,
						recipient: r.is_master_group
							? {
									id: 0,
									name: 'Master'
								}
							: r.recipient_character_id && r.recipient_name
								? {
										id: r.recipient_character_id,
										name: r.recipient_name
									}
								: undefined
					}))
				};
			})
		);
	}

	/**
	 * Find message by ID with all relations
	 */
	async findById(id: number) {
		return this.enrichMessageById(this.db, id);
	}

	/**
	 * Enrich a message by ID with all relations (works with both db and transaction)
	 */
	private async enrichMessageById(dbOrTx: any, id: number) {
		const message = await dbOrTx.query.chat_messages.findFirst({
			where: eq(chat_messages.id, id)
		});

		if (!message) {
			return null;
		}

		// Get character info
		const character = await dbOrTx.query.characters.findFirst({
			where: eq(characters.id, message.character_id),
			columns: {
				id: true,
				name: true,
				profile_thumbnail: true
			}
		});

		// Get dice rolls
		const rolls = await dbOrTx
			.select({
				id: dice_rolls.id,
				chat_message_id: dice_rolls.chat_message_id,
				ability_id: dice_rolls.ability_id,
				dice_sides: dice_rolls.dice_sides,
				dice_roll_result: dice_rolls.dice_roll_result,
				ability_skill_modifier: dice_rolls.ability_skill_modifier,
				ability_skill_name: dice_rolls.ability_skill_name,
				ability_level_modifier: dice_rolls.ability_level_modifier,
				extra_modifier: dice_rolls.extra_modifier,
				total: dice_rolls.total,
				status: dice_rolls.status,
				visible_for_players: dice_rolls.visible_for_players,
				created_at: dice_rolls.created_at,
				ability_name: abilities.name,
				ability_type: abilities.type,
				ability_use_type: abilities.use_type,
				ability_level: character_abilities.level
			})
			.from(dice_rolls)
			.leftJoin(abilities, eq(dice_rolls.ability_id, abilities.id))
			.leftJoin(
				character_abilities,
				and(
					eq(character_abilities.character_id, message.character_id),
					eq(character_abilities.ability_id, dice_rolls.ability_id)
				)
			)
			.where(eq(dice_rolls.chat_message_id, message.id));

		// Get item usages
		const items = await dbOrTx
			.select()
			.from(item_usages)
			.where(eq(item_usages.chat_message_id, message.id));

		// Get whisper recipients
		const recipients = await dbOrTx
			.select({
				id: whisper_recipients.id,
				chat_message_id: whisper_recipients.chat_message_id,
				recipient_character_id: whisper_recipients.recipient_character_id,
				is_master_group: whisper_recipients.is_master_group,
				created_at: whisper_recipients.created_at,
				recipient_name: characters.name
			})
			.from(whisper_recipients)
			.leftJoin(characters, eq(whisper_recipients.recipient_character_id, characters.id))
			.where(eq(whisper_recipients.chat_message_id, message.id));

		return {
			...message,
			character: character || undefined,
			dice_rolls: rolls.map((r: typeof rolls[0]) => ({
				id: r.id,
				chat_message_id: r.chat_message_id,
				ability_id: r.ability_id,
				dice_sides: r.dice_sides,
				dice_roll_result: r.dice_roll_result,
				ability_skill_modifier: r.ability_skill_modifier,
				ability_skill_name: r.ability_skill_name,
				ability_level_modifier: r.ability_level_modifier,
				extra_modifier: r.extra_modifier,
				total: r.total,
				status: r.status,
				visible_for_players: r.visible_for_players,
				created_at: r.created_at,
				ability: r.ability_id
					? {
							id: r.ability_id,
							name: r.ability_name!,
							type: r.ability_type!,
							use_type: r.ability_use_type!,
							level: r.ability_level ?? 1
						}
					: undefined
			})),
			item_usages: items,
			whisper_recipients: recipients.map((r: typeof recipients[0]) => ({
				id: r.id,
				chat_message_id: r.chat_message_id,
				recipient_character_id: r.recipient_character_id,
				is_master_group: r.is_master_group,
				created_at: r.created_at,
				recipient: r.is_master_group
					? {
							id: 0,
							name: 'Master'
						}
					: r.recipient_character_id && r.recipient_name
						? {
								id: r.recipient_character_id,
								name: r.recipient_name
							}
						: undefined
			}))
		};
	}

	/**
	 * Find messages by location with optional time filter
	 */
	async findByLocation(
		location_id: number,
		limit: number,
		before_id?: number,
		since?: Date
	) {
		const history_hours = since
			? Math.ceil((Date.now() - since.getTime()) / (1000 * 60 * 60))
			: undefined;

		return this.findByLocationPaginated(location_id, limit, before_id, history_hours);
	}

	/**
	 * Count messages in a location with optional time filter
	 */
	async countByLocation(location_id: number, since?: Date): Promise<number> {
		let conditions = [
			eq(chat_messages.location_id, location_id),
			eq(chat_messages.status, 'active' as MessageStatus)
		];

		if (since) {
			conditions.push(gte(chat_messages.created_at, since));
		}

		const result = await this.db
			.select({ count: sql<number>`count(*)` })
			.from(chat_messages)
			.where(and(...conditions));

		return Number(result[0]?.count ?? 0);
	}

	/**
	 * Count messages in a location within a time range
	 */
	async countByTimeRange(location_id: number, start_time: Date, end_time?: Date): Promise<number> {
		const conditions = [
			eq(chat_messages.location_id, location_id),
			eq(chat_messages.status, 'active' as MessageStatus),
			gte(chat_messages.created_at, start_time)
		];

		if (end_time) {
			conditions.push(lt(chat_messages.created_at, end_time));
		}

		const result = await this.db
			.select({ count: sql<number>`count(*)` })
			.from(chat_messages)
			.where(and(...conditions));

		return Number(result[0]?.count ?? 0);
	}

	/**
	 * Find the start of the current session by detecting the most recent significant time gap.
	 * Uses LAG() window function to find gaps >= gap_minutes between consecutive messages.
	 * Returns the timestamp of the first message after the most recent gap, or null if no gap found.
	 */
	async findSessionStart(location_id: number, gap_minutes: number): Promise<Date | null> {
		const result = await this.db.execute(sql`
			SELECT m.created_at as session_start
			FROM (
				SELECT created_at,
					TIMESTAMPDIFF(MINUTE, LAG(created_at) OVER (ORDER BY created_at), created_at) as gap_minutes
				FROM ${chat_messages}
				WHERE ${chat_messages.location_id} = ${location_id}
					AND ${chat_messages.status} = 'active'
			) m
			WHERE m.gap_minutes >= ${gap_minutes}
			ORDER BY m.created_at DESC
			LIMIT 1
		`);

		const rows = result[0] as unknown as Array<{ session_start: Date }>;
		if (!rows || rows.length === 0) {
			return null;
		}

		return new Date(rows[0].session_start);
	}

	/**
	 * Check if a character has at least one message in a location after a given time
	 */
	async hasCharacterMessages(location_id: number, character_id: number, since: Date): Promise<boolean> {
		const result = await this.db
			.select({ id: chat_messages.id })
			.from(chat_messages)
			.where(
				and(
					eq(chat_messages.location_id, location_id),
					eq(chat_messages.character_id, character_id),
					eq(chat_messages.status, 'active' as MessageStatus),
					gte(chat_messages.created_at, since)
				)
			)
			.limit(1);

		return result.length > 0;
	}

	/**
	 * Find the earliest message timestamp in a location
	 */
	async findEarliestMessageTime(location_id: number): Promise<Date | null> {
		const result = await this.db
			.select({ created_at: chat_messages.created_at })
			.from(chat_messages)
			.where(
				and(
					eq(chat_messages.location_id, location_id),
					eq(chat_messages.status, 'active' as MessageStatus)
				)
			)
			.orderBy(asc(chat_messages.created_at))
			.limit(1);

		if (result.length === 0) {
			return null;
		}

		return result[0].created_at;
	}
}
