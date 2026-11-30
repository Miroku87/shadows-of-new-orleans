/**
 * Repository for private messages
 */

import { database_connection } from '../connection';
import {
	private_message_conversations,
	private_message_participants,
	private_messages,
	characters
} from '../schema';
import { eq, and, ne, desc, asc, sql, like, or, isNull, isNotNull } from 'drizzle-orm';
import type {
	ConversationListItem,
	ConversationDetails,
	PrivateMessage,
	PrivateMessageType,
	CreateConversationFormData,
	SendMessageFormData
} from '$lib/types/private_messages';
import {
	mapToConversationListItem,
	mapToPrivateMessage,
	mapToMinimalCharacter
} from '../mappers/private_message_mapper';
import {
	CONVERSATIONS_PER_PAGE,
	MESSAGES_PER_PAGE,
	MIN_GROUP_NAME_LENGTH,
	MAX_GROUP_NAME_LENGTH,
	MIN_MESSAGE_LENGTH,
	MAX_MESSAGE_LENGTH
} from '$lib/config/private_messaging';

/**
 * Repository for managing private messages and conversations
 */
export class PrivateMessageRepository {
	private db = database_connection.getDB();

	/**
	 * Get conversations for a character with pagination and filtering
	 */
	async getConversationsForCharacter(
		character_id: number,
		type: PrivateMessageType,
		options: {
			limit?: number;
			offset?: number;
			search?: string;
			order_direction?: 'asc' | 'desc';
		} = {}
	): Promise<{ conversations: ConversationListItem[]; total: number }> {
		const limit = options.limit ?? CONVERSATIONS_PER_PAGE;
		const offset = options.offset ?? 0;
		const order_direction = options.order_direction ?? 'desc';

		// Build WHERE clause conditions
		const where_conditions: any[] = [
			eq(private_message_participants.character_id, character_id),
			eq(private_message_conversations.type, type),
			isNull(private_message_participants.left_at)
		];

		if (options.search) {
			const search_term = `%${options.search}%`;
			where_conditions.push(
				or(
					like(private_message_conversations.group_name, search_term)
				)
			);
		}

		// Base query: conversations where character is participant
		const query = this.db
			.select({
				conversation_id: private_message_conversations.id,
				type: private_message_conversations.type,
				group_name: private_message_conversations.group_name,
				created_at: private_message_conversations.created_at,
				updated_at: private_message_conversations.updated_at,
				unread_count: private_message_participants.unread_count
			})
			.from(private_message_conversations)
			.innerJoin(
				private_message_participants,
				eq(private_message_conversations.id, private_message_participants.conversation_id)
			)
			.where(and(...where_conditions));

		// Get total count
		const count_result = await this.db
			.select({ count: sql<number>`COUNT(*)` })
			.from(private_message_conversations)
			.innerJoin(
				private_message_participants,
				eq(private_message_conversations.id, private_message_participants.conversation_id)
			)
			.where(
				and(
					eq(private_message_participants.character_id, character_id),
					eq(private_message_conversations.type, type),
					isNull(private_message_participants.left_at)
				)
			);

		const total = count_result[0]?.count ?? 0;

		// Order and paginate
		const order = order_direction === 'asc' ? asc : desc;
		const results = await query
			.orderBy(order(private_message_conversations.updated_at))
			.limit(limit)
			.offset(offset);

		// Fetch last message for each conversation, skip empty ones
		const conversations: ConversationListItem[] = [];

		for (const result of results) {
			// Get last non-system message with sender name
			const last_message = await this.db
				.select({
					id: private_messages.id,
					conversation_id: private_messages.conversation_id,
					sender_character_id: private_messages.sender_character_id,
					sender_name: characters.name,
					message: private_messages.message,
					created_at: private_messages.created_at
				})
				.from(private_messages)
				.leftJoin(characters, eq(private_messages.sender_character_id, characters.id))
				.where(
					and(
						eq(private_messages.conversation_id, result.conversation_id),
						isNotNull(private_messages.sender_character_id)
					)
				)
				.orderBy(desc(private_messages.created_at))
				.limit(1);

			// Skip conversations with no messages (empty conversations)
			if (!last_message.length) {
				continue;
			}

			// Get all participants for this conversation (including those who left, for display purposes)
			const participants = await this.db
				.select({
					character_id: private_message_participants.character_id,
					character_name: characters.name,
					unread_count: private_message_participants.unread_count
				})
				.from(private_message_participants)
				.innerJoin(
					characters,
					eq(private_message_participants.character_id, characters.id)
				)
				.where(
					eq(private_message_participants.conversation_id, result.conversation_id)
				);

			conversations.push(
				mapToConversationListItem(
					{
						id: result.conversation_id,
						type: result.type,
						group_name: result.group_name,
						created_at: result.created_at,
						updated_at: result.updated_at
					},
					participants,
					last_message[0] ?? null,
					character_id
				)
			);
		}

		return { conversations, total };
	}

	/**
	 * Get conversation by ID with all participants and messages
	 */
	async getConversationById(
		conversation_id: number,
		character_id: number,
		options: { limit?: number } = {}
	): Promise<ConversationDetails | null> {
		// Verify character is participant
		const is_participant = await this.isParticipant(conversation_id, character_id);
		if (!is_participant) {
			return null;
		}

		// Get conversation data
		const conversation = await this.db
			.select()
			.from(private_message_conversations)
			.where(eq(private_message_conversations.id, conversation_id))
			.limit(1);

		if (!conversation.length) {
			return null;
		}

		const conv = conversation[0];

		// Get all participants (including those who left, for display purposes)
		const participants = await this.db
			.select({
				character_id: private_message_participants.character_id,
				character_name: characters.name
			})
			.from(private_message_participants)
			.innerJoin(
				characters,
				eq(private_message_participants.character_id, characters.id)
			)
			.where(
				eq(private_message_participants.conversation_id, conversation_id)
			);

		// Get creator info
		const creator = await this.db
			.select()
			.from(characters)
			.where(eq(characters.id, conv.created_by_character_id))
			.limit(1);

		// Get messages
		const messages = await this.getMessages(conversation_id, character_id, options);

		// Get unread count for current character
		const unread = await this.db
			.select({ unread_count: private_message_participants.unread_count })
			.from(private_message_participants)
			.where(
				and(
					eq(private_message_participants.conversation_id, conversation_id),
					eq(private_message_participants.character_id, character_id)
				)
			)
			.limit(1);

		return {
			id: conv.id,
			type: conv.type,
			group_name: conv.group_name,
			participants: participants.map((p) => ({
				id: p.character_id,
				name: p.character_name
			})),
			messages,
			unread_count: unread[0]?.unread_count ?? 0,
			created_by: creator.length ? mapToMinimalCharacter(creator[0]) : { id: 0, name: 'Unknown' },
			created_at: conv.created_at,
			updated_at: conv.updated_at
		};
	}

	/**
	 * Get messages for a conversation with pagination
	 */
	async getMessages(
		conversation_id: number,
		character_id: number,
		options: { limit?: number; before_id?: number } = {}
	): Promise<PrivateMessage[]> {
		const limit = options.limit ?? MESSAGES_PER_PAGE;

		// Build WHERE clause conditions
		const where_conditions: any[] = [eq(private_messages.conversation_id, conversation_id)];
		if (options.before_id) {
			where_conditions.push(sql`${private_messages.id} < ${options.before_id}`);
		}

		// When loading initial messages (no before_id), get the most recent ones
		// When loading older messages (with before_id), get messages before that ID
		const order_direction = options.before_id ? asc : desc;

		const messages = await this.db
			.select({
				id: private_messages.id,
				conversation_id: private_messages.conversation_id,
				sender_character_id: private_messages.sender_character_id,
				sender_name: characters.name,
				message: private_messages.message,
				reply_to_message_id: private_messages.reply_to_message_id,
				created_at: private_messages.created_at
			})
			.from(private_messages)
			.leftJoin(characters, eq(private_messages.sender_character_id, characters.id))
			.where(and(...where_conditions))
			.orderBy(order_direction(private_messages.created_at))
			.limit(limit);

		// If we got messages in desc order (initial load), reverse them to show oldest first
		if (!options.before_id) {
			messages.reverse();
		}

		// Map messages and handle replies
		const mapped_messages: PrivateMessage[] = [];

		for (const msg of messages) {
			// Get reply-to data if exists
			let reply_to_data = null;
			if (msg.reply_to_message_id) {
				const reply = await this.db
					.select({
						id: private_messages.id,
						message: private_messages.message,
						sender_name: characters.name
					})
					.from(private_messages)
					.leftJoin(characters, eq(private_messages.sender_character_id, characters.id))
					.where(eq(private_messages.id, msg.reply_to_message_id))
					.limit(1);

				if (reply.length) {
					reply_to_data = {
						id: reply[0].id,
						message: reply[0].message,
						sender_name: reply[0].sender_name
					};
				}
			}

			mapped_messages.push(
				mapToPrivateMessage({
					...msg,
					reply_to_message_text: reply_to_data?.message,
					reply_to_sender_name: reply_to_data?.sender_name
				})
			);
		}

		return mapped_messages;
	}

	/**
	 * Create a new conversation with initial message
	 */
	async createConversation(
		data: CreateConversationFormData & { sender_id: number }
	): Promise<ConversationDetails> {
		// Validate inputs
		const participant_count = data.recipient_ids.length + 1; // +1 for sender
		const is_group = participant_count > 2; // 3+ participants = group, 2 = 1:1

		if (is_group && data.group_name) {
			if (
				data.group_name.length < MIN_GROUP_NAME_LENGTH ||
				data.group_name.length > MAX_GROUP_NAME_LENGTH
			) {
				throw new Error('Group name length invalid');
			}
		} else if (is_group && !data.group_name) {
			throw new Error('Group name required for groups');
		}

		if (data.message) {
			if (data.message.length < MIN_MESSAGE_LENGTH || data.message.length > MAX_MESSAGE_LENGTH) {
				throw new Error('Message length invalid');
			}
		}

		if (!data.recipient_ids.length) {
			throw new Error('At least one recipient required');
		}
		if (data.recipient_ids.includes(data.sender_id)) {
			throw new Error('Cannot send message to yourself');
		}

		// Use transaction for atomicity
		return await this.db.transaction(async (tx) => {
			// 1. Create conversation
			await tx.insert(private_message_conversations).values({
				type: data.type,
				group_name: is_group ? data.group_name : null,
				created_by_character_id: data.sender_id,
				created_at: new Date(),
				updated_at: new Date()
			});

			// Fetch the created conversation by getting the most recent one by this sender
			const conversations = await tx.select()
				.from(private_message_conversations)
				.where(eq(private_message_conversations.created_by_character_id, data.sender_id))
				.orderBy(desc(private_message_conversations.created_at))
				.limit(1);

			if (!conversations.length) throw new Error('Failed to create conversation');
			const conversation_id = conversations[0].id;

			// 2. Add sender as participant (with unread_count = 0)
			await tx.insert(private_message_participants).values({
				conversation_id,
				character_id: data.sender_id,
				unread_count: 0,
				created_at: new Date()
			});

			// 3. Add recipients as participants (unread_count depends on message existence)
			const recipient_unread_count = data.message ? 1 : 0;
			for (const recipient_id of data.recipient_ids) {
				await tx.insert(private_message_participants).values({
					conversation_id,
					character_id: recipient_id,
					unread_count: recipient_unread_count,
					created_at: new Date()
				});
			}

			// 4. Create initial message if provided
			if (data.message) {
				await tx.insert(private_messages).values({
					conversation_id,
					sender_character_id: data.sender_id,
					message: data.message,
					created_at: new Date()
				});
			}

			// 5. Fetch participants with names (within transaction)
			const participants_with_names = await tx
				.select({
					character_id: private_message_participants.character_id,
					character_name: characters.name
				})
				.from(private_message_participants)
				.innerJoin(
					characters,
					eq(private_message_participants.character_id, characters.id)
				)
				.where(eq(private_message_participants.conversation_id, conversation_id));

			// 6. Fetch creator
			const creator = await tx
				.select()
				.from(characters)
				.where(eq(characters.id, data.sender_id))
				.limit(1);

			// 7. Build ConversationDetails
			const conversation_details: ConversationDetails = {
				id: conversation_id,
				type: data.type,
				group_name: is_group ? data.group_name! : null,
				participants: participants_with_names.map((p) => ({
					id: p.character_id,
					name: p.character_name
				})),
				messages: [],
				unread_count: 0,
				created_by: creator.length ? mapToMinimalCharacter(creator[0]) : { id: 0, name: 'Unknown' },
				created_at: conversations[0].created_at,
				updated_at: conversations[0].updated_at
			};

			return conversation_details;
		});
	}

	/**
	 * Find 1:1 conversation between two characters
	 */
	async findConversationByParticipants(
		participant_ids: number[],
		type: PrivateMessageType
	): Promise<number | null> {
		if (participant_ids.length !== 2) {
			return null;
		}

		// Find conversations where:
		// 1. group_name IS NULL (indicates 1:1 chat)
		// 2. type matches
		// 3. Has exactly 2 participants
		// 4. Those participants are exactly the ones specified

		const all_conversations = await this.db
			.select({
				conversation_id: private_message_conversations.id
			})
			.from(private_message_conversations)
			.where(
				and(
					eq(private_message_conversations.type, type),
					sql`${private_message_conversations.group_name} IS NULL`
				)
			);

		// For each conversation, check if it has exactly the right participants
		for (const conv of all_conversations) {
			const participants = await this.db
				.select({ character_id: private_message_participants.character_id })
				.from(private_message_participants)
				.where(eq(private_message_participants.conversation_id, conv.conversation_id));

			if (participants.length !== 2) continue;

			const participant_set = new Set(participants.map(p => p.character_id));
			const target_set = new Set(participant_ids);

			// Check if sets are equal
			if (
				participant_set.size === target_set.size &&
				[...participant_set].every(id => target_set.has(id))
			) {
				return conv.conversation_id;
			}
		}

		return null;
	}

	/**
	 * Add message to existing conversation
	 */
	async addMessage(data: SendMessageFormData & { conversation_id: number; sender_id: number }): Promise<PrivateMessage> {
		// Validate message
		if (data.message.length < MIN_MESSAGE_LENGTH || data.message.length > MAX_MESSAGE_LENGTH) {
			throw new Error('Message length invalid');
		}

		// Verify character is participant
		const is_participant = await this.isParticipant(data.conversation_id, data.sender_id);
		if (!is_participant) {
			throw new Error('Not a participant in this conversation');
		}

		// Validate reply_to if provided
		if (data.reply_to_message_id) {
			const reply_msg = await this.db
				.select()
				.from(private_messages)
				.where(
					and(
						eq(private_messages.id, data.reply_to_message_id),
						eq(private_messages.conversation_id, data.conversation_id)
					)
				)
				.limit(1);

			if (!reply_msg.length) {
				throw new Error('Reply message not found in this conversation');
			}
		}

		return await this.db.transaction(async (tx) => {
			// 1. Insert message and get the inserted ID
			const result = await tx.insert(private_messages).values({
				conversation_id: data.conversation_id,
				sender_character_id: data.sender_id,
				message: data.message,
				reply_to_message_id: data.reply_to_message_id,
				created_at: new Date()
			});

			// Get the inserted message ID
			const inserted_id = Number(result[0].insertId);

			// 2. Increment unread_count for all participants except sender
			await tx
				.update(private_message_participants)
				.set({
					unread_count: sql`${private_message_participants.unread_count} + 1`
				})
				.where(
					and(
						eq(private_message_participants.conversation_id, data.conversation_id),
						ne(private_message_participants.character_id, data.sender_id)
					)
				);

			// 3. Update conversation updated_at
			await tx
				.update(private_message_conversations)
				.set({ updated_at: new Date() })
				.where(eq(private_message_conversations.id, data.conversation_id));

			// 4. Fetch and return the newly inserted message with full data
			const message_data = await tx
				.select({
					id: private_messages.id,
					conversation_id: private_messages.conversation_id,
					sender_character_id: private_messages.sender_character_id,
					sender_name: characters.name,
					message: private_messages.message,
					reply_to_message_id: private_messages.reply_to_message_id,
					created_at: private_messages.created_at
				})
				.from(private_messages)
				.leftJoin(characters, eq(private_messages.sender_character_id, characters.id))
				.where(eq(private_messages.id, inserted_id))
				.limit(1);

			if (!message_data.length) {
				throw new Error('Failed to fetch created message');
			}

			const msg = message_data[0];

			// Get reply-to data if exists
			let reply_to_data = null;
			if (msg.reply_to_message_id) {
				const reply = await tx
					.select({
						id: private_messages.id,
						message: private_messages.message,
						sender_name: characters.name
					})
					.from(private_messages)
					.leftJoin(characters, eq(private_messages.sender_character_id, characters.id))
					.where(eq(private_messages.id, msg.reply_to_message_id))
					.limit(1);

				if (reply.length) {
					reply_to_data = {
						id: reply[0].id,
						message: reply[0].message,
						sender_name: reply[0].sender_name
					};
				}
			}

			return mapToPrivateMessage({
				...msg,
				reply_to_message_text: reply_to_data?.message,
				reply_to_sender_name: reply_to_data?.sender_name
			});
		});
	}

	/**
	 * Mark conversation as read for a character
	 */
	async markAsRead(conversation_id: number, character_id: number): Promise<void> {
		await this.db
			.update(private_message_participants)
			.set({
				unread_count: 0,
				last_read_at: new Date()
			})
			.where(
				and(
					eq(private_message_participants.conversation_id, conversation_id),
					eq(private_message_participants.character_id, character_id)
				)
			);
	}

	/**
	 * Mark conversation as unread for a character
	 */
	async markAsUnread(conversation_id: number, character_id: number): Promise<void> {
		// Set unread_count to 1 to indicate unread status
		await this.db
			.update(private_message_participants)
			.set({
				unread_count: 1,
				last_read_at: null
			})
			.where(
				and(
					eq(private_message_participants.conversation_id, conversation_id),
					eq(private_message_participants.character_id, character_id)
				)
			);
	}

	/**
	 * Remove character from conversation (soft delete)
	 */
	async removeParticipant(conversation_id: number, character_id: number): Promise<void> {
		// Impostare left_at per il partecipante
		await this.db
			.update(private_message_participants)
			.set({ left_at: new Date() })
			.where(
				and(
					eq(private_message_participants.conversation_id, conversation_id),
					eq(private_message_participants.character_id, character_id)
				)
			);

		// Verificare se chi sta lasciando è il creatore
		const conversation = await this.db
			.select()
			.from(private_message_conversations)
			.where(eq(private_message_conversations.id, conversation_id))
			.limit(1);

		if (conversation.length === 0) return;

		// Get character name for system message
		const character = await this.db
			.select({ name: characters.name })
			.from(characters)
			.where(eq(characters.id, character_id))
			.limit(1);

		if (conversation[0].created_by_character_id === character_id) {
			// Trovare il partecipante attivo con ID più basso
			const next_creator = await this.db
				.select()
				.from(private_message_participants)
				.where(
					and(
						eq(private_message_participants.conversation_id, conversation_id),
						isNull(private_message_participants.left_at)
					)
				)
				.orderBy(asc(private_message_participants.character_id))
				.limit(1);

			// Se c'è un altro partecipante attivo, trasferire il ruolo
			if (next_creator.length > 0) {
				await this.db
					.update(private_message_conversations)
					.set({ created_by_character_id: next_creator[0].character_id })
					.where(eq(private_message_conversations.id, conversation_id));
			}
		}

		// Creare messaggio di sistema per notificare l'uscita (solo per gruppi)
		if (character.length > 0 && conversation[0].group_name) {
			const system_message = `${character[0].name} ha lasciato il gruppo`;

			await this.db.insert(private_messages).values({
				conversation_id,
				sender_character_id: null,
				message: system_message,
				reply_to_message_id: null,
				created_at: new Date()
			});

			// Aggiornare timestamp conversazione
			await this.db
				.update(private_message_conversations)
				.set({ updated_at: new Date() })
				.where(eq(private_message_conversations.id, conversation_id));
		}
	}

	/**
	 * Add participants to existing group conversation with system message
	 */
	async addParticipants(
		conversation_id: number,
		new_participant_ids: number[],
		creator_id: number
	): Promise<void> {
		if (!new_participant_ids.length) {
			throw new Error('At least one participant required');
		}

		await this.db.transaction(async (tx) => {
			// 1. Verify conversation exists and is group
			const conversation = await tx
				.select()
				.from(private_message_conversations)
				.where(eq(private_message_conversations.id, conversation_id))
				.limit(1);

			if (!conversation.length) {
				throw new Error('Conversation not found');
			}

			if (!conversation[0].group_name) {
				throw new Error('Cannot add participants to 1:1 conversations');
			}

			// 2. Verify creator permission
			if (conversation[0].created_by_character_id !== creator_id) {
				throw new Error('Only conversation creator can add participants');
			}

			// 3. Get current participants (inclusi quelli che hanno lasciato)
			const current_participants = await tx
				.select({
					character_id: private_message_participants.character_id,
					left_at: private_message_participants.left_at
				})
				.from(private_message_participants)
				.where(eq(private_message_participants.conversation_id, conversation_id));

			const current_active_ids = new Set(
				current_participants.filter((p) => p.left_at === null).map((p) => p.character_id)
			);

			const left_participants = current_participants.filter((p) => p.left_at !== null);
			const left_ids = new Set(left_participants.map((p) => p.character_id));

			// 4. Separate into: new participants vs returning participants
			const truly_new_ids = new_participant_ids.filter(
				(id) => !current_active_ids.has(id) && !left_ids.has(id)
			);
			const returning_ids = new_participant_ids.filter((id) => left_ids.has(id));

			if (!truly_new_ids.length && !returning_ids.length) {
				throw new Error('All specified participants already in conversation');
			}

			// 5a. Reset left_at for returning participants
			for (const participant_id of returning_ids) {
				await tx
					.update(private_message_participants)
					.set({ left_at: null })
					.where(
						and(
							eq(private_message_participants.conversation_id, conversation_id),
							eq(private_message_participants.character_id, participant_id)
						)
					);
			}

			// 5b. Add truly new participants
			for (const participant_id of truly_new_ids) {
				await tx.insert(private_message_participants).values({
					conversation_id,
					character_id: participant_id,
					unread_count: 0,
					created_at: new Date()
				});
			}

			// 6. Get names for system message (new + returning)
			const all_added_ids = [...truly_new_ids, ...returning_ids];
			const new_participants = await tx
				.select({ id: characters.id, name: characters.name })
				.from(characters)
				.where(
					sql`${characters.id} IN (${sql.join(
						all_added_ids.map((id) => sql`${id}`),
						sql`, `
					)})`
				);

			const participant_names = new_participants.map((p) => p.name).join(', ');
			const verb = all_added_ids.length === 1 ? 'aggiunto' : 'aggiunti';

			// 7. Insert system message (sender_character_id = NULL)
			const system_message_text = `${participant_names} ${verb} alla conversazione`;

			await tx.insert(private_messages).values({
				conversation_id,
				sender_character_id: null,
				message: system_message_text,
				reply_to_message_id: null,
				created_at: new Date()
			});

			// 8. Update conversation timestamp
			await tx
				.update(private_message_conversations)
				.set({ updated_at: new Date() })
				.where(eq(private_message_conversations.id, conversation_id));
		});
	}

	/**
	 * Get total unread message count for a character
	 */
	async getUnreadCount(character_id: number, type?: PrivateMessageType): Promise<number> {
		// Build WHERE clause conditions
		const where_conditions: any[] = [
			eq(private_message_participants.character_id, character_id),
			isNull(private_message_participants.left_at)
		];
		if (type) {
			where_conditions.push(eq(private_message_conversations.type, type));
		}

		const result = await this.db
			.select({ total: sql<number>`SUM(${private_message_participants.unread_count})` })
			.from(private_message_participants)
			.innerJoin(
				private_message_conversations,
				eq(private_message_participants.conversation_id, private_message_conversations.id)
			)
			.where(and(...where_conditions));

		return Number(result[0]?.total) || 0;
	}

	/**
	 * Get unread counts broken down by type
	 */
	async getUnreadCountsByType(character_id: number): Promise<{
		in_game: number;
		off_game: number;
		total: number;
	}> {
		const in_game = await this.getUnreadCount(character_id, 'in_game');
		const off_game = await this.getUnreadCount(character_id, 'off_game');

		return {
			in_game,
			off_game,
			total: in_game + off_game
		};
	}

	/**
	 * Get all participant character IDs for a conversation
	 */
	async getParticipantIds(conversation_id: number): Promise<number[]> {
		const participants = await this.db
			.select({ character_id: private_message_participants.character_id })
			.from(private_message_participants)
			.where(eq(private_message_participants.conversation_id, conversation_id));

		return participants.map(p => p.character_id);
	}

	/**
	 * Check if character is a participant in conversation
	 */
	async isParticipant(conversation_id: number, character_id: number): Promise<boolean> {
		const result = await this.db
			.select()
			.from(private_message_participants)
			.where(
				and(
					eq(private_message_participants.conversation_id, conversation_id),
					eq(private_message_participants.character_id, character_id),
					isNull(private_message_participants.left_at)
				)
			)
			.limit(1);

		return result.length > 0;
	}

	/**
	 * Find existing 1:1 conversation between two characters or create new one
	 */
	async findOrCreate1to1Conversation(
		character_id_1: number,
		character_id_2: number,
		type: PrivateMessageType
	): Promise<number> {
		// Search for existing 1:1 conversation between these two characters
		// A 1:1 conversation has group_name = NULL and exactly 2 participants
		// We search regardless of left_at to support rejoin after deletion
		const all_1to1_conversations = await this.db
			.select({
				conversation_id: private_message_conversations.id
			})
			.from(private_message_conversations)
			.where(
				and(
					eq(private_message_conversations.type, type),
					sql`${private_message_conversations.group_name} IS NULL`
				)
			);

		for (const conv of all_1to1_conversations) {
			const participants = await this.db
				.select({
					character_id: private_message_participants.character_id,
					left_at: private_message_participants.left_at
				})
				.from(private_message_participants)
				.where(eq(private_message_participants.conversation_id, conv.conversation_id));

			if (participants.length !== 2) continue;

			const ids = new Set(participants.map((p) => p.character_id));
			if (!ids.has(character_id_1) || !ids.has(character_id_2)) continue;

			// Found the 1:1 conversation between these two characters
			const my_participant = participants.find((p) => p.character_id === character_id_1);

			// If the current user had left, rejoin by clearing left_at
			if (my_participant?.left_at !== null) {
				await this.db
					.update(private_message_participants)
					.set({ left_at: null })
					.where(
						and(
							eq(private_message_participants.conversation_id, conv.conversation_id),
							eq(private_message_participants.character_id, character_id_1)
						)
					);
			}

			return conv.conversation_id;
		}

		// No existing conversation found, create new one
		await this.db.insert(private_message_conversations).values({
			type,
			group_name: null,
			created_by_character_id: character_id_1,
			created_at: new Date(),
			updated_at: new Date()
		});

		// Get the created conversation ID
		const created = await this.db
			.select({ id: private_message_conversations.id })
			.from(private_message_conversations)
			.where(eq(private_message_conversations.created_by_character_id, character_id_1))
			.orderBy(desc(private_message_conversations.created_at))
			.limit(1);

		const conversation_id = created[0].id;

		// Add both participants
		await this.db.insert(private_message_participants).values([
			{
				conversation_id,
				character_id: character_id_1,
				unread_count: 0,
				created_at: new Date()
			},
			{
				conversation_id,
				character_id: character_id_2,
				unread_count: 0,
				created_at: new Date()
			}
		]);

		return conversation_id;
	}

	/**
	 * Update group name of a conversation (only creator can do this)
	 */
	async updateGroupName(
		conversation_id: number,
		new_group_name: string,
		requester_character_id: number
	): Promise<void> {
		if (
			new_group_name.length < MIN_GROUP_NAME_LENGTH ||
			new_group_name.length > MAX_GROUP_NAME_LENGTH
		) {
			throw new Error('Group name length invalid');
		}

		const conversation = await this.db
			.select()
			.from(private_message_conversations)
			.where(eq(private_message_conversations.id, conversation_id))
			.limit(1);

		if (!conversation.length) {
			throw new Error('Conversation not found');
		}

		if (!conversation[0].group_name) {
			throw new Error('Cannot rename a 1:1 conversation');
		}

		if (conversation[0].created_by_character_id !== requester_character_id) {
			throw new Error('Only conversation creator can rename');
		}

		await this.db
			.update(private_message_conversations)
			.set({ group_name: new_group_name, updated_at: new Date() })
			.where(eq(private_message_conversations.id, conversation_id));
	}

	/**
	 * Search conversations by subject and participants
	 */
	async search(
		character_id: number,
		query_text: string,
		type: PrivateMessageType
	): Promise<ConversationListItem[]> {
		// Search in group names only (participant names searched separately in next version)
		const search_term = `%${query_text}%`;

		const conversations = await this.db
			.select({
				conversation_id: private_message_conversations.id,
				type: private_message_conversations.type,
				group_name: private_message_conversations.group_name,
				created_at: private_message_conversations.created_at,
				updated_at: private_message_conversations.updated_at,
				unread_count: private_message_participants.unread_count
			})
			.from(private_message_conversations)
			.innerJoin(
				private_message_participants,
				eq(private_message_conversations.id, private_message_participants.conversation_id)
			)
			.where(
				and(
					eq(private_message_participants.character_id, character_id),
					eq(private_message_conversations.type, type),
					like(private_message_conversations.group_name, search_term)
				)
			)
			.orderBy(desc(private_message_conversations.updated_at));

		// Map results
		const results: ConversationListItem[] = [];

		for (const conv of conversations) {
			const participants = await this.db
				.select({
					character_id: private_message_participants.character_id,
					character_name: characters.name
				})
				.from(private_message_participants)
				.innerJoin(
					characters,
					eq(private_message_participants.character_id, characters.id)
				)
				.where(eq(private_message_participants.conversation_id, conv.conversation_id));

			const last_message = await this.db
				.select({
					id: private_messages.id,
					conversation_id: private_messages.conversation_id,
					sender_character_id: private_messages.sender_character_id,
					sender_name: characters.name,
					message: private_messages.message,
					created_at: private_messages.created_at
				})
				.from(private_messages)
				.leftJoin(characters, eq(private_messages.sender_character_id, characters.id))
				.where(
					and(
						eq(private_messages.conversation_id, conv.conversation_id),
						isNotNull(private_messages.sender_character_id)
					)
				)
				.orderBy(desc(private_messages.created_at))
				.limit(1);

			results.push(
				mapToConversationListItem(
					{
						id: conv.conversation_id,
						type: conv.type,
						group_name: conv.group_name,
						created_at: conv.created_at,
						updated_at: conv.updated_at
					},
					participants,
					last_message[0] ?? null,
					character_id
				)
			);
		}

		return results;
	}

	/**
	 * Get a character's approval status
	 */
	async getCharacterStatus(character_id: number): Promise<string | null> {
		const result = await this.db
			.select({ status: characters.status })
			.from(characters)
			.where(eq(characters.id, character_id))
			.limit(1);

		return result[0]?.status ?? null;
	}

	/**
	 * Get the type of a conversation by its ID
	 */
	async getConversationType(conversation_id: number): Promise<string | null> {
		const result = await this.db
			.select({ type: private_message_conversations.type })
			.from(private_message_conversations)
			.where(eq(private_message_conversations.id, conversation_id))
			.limit(1);

		return result[0]?.type ?? null;
	}
}
