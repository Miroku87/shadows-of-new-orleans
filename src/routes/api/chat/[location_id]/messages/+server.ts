// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getChatMessageRepository,
	getCharacterPresenceRepository,
	getCharacterRepository,
	getWildMagicRepository
} from '$lib/database/repository_factory';
import { validateMessageFormData } from '$lib/server/chat/message_validator';
import { processMessageForCreation } from '$lib/server/chat/message_processor';
import { filterVisibleChatMessages } from '$lib/server/chat/message_utils';
import type { SendMessageFormData, CreateChatMessageData, CreateWhisperRecipientData } from '$lib/types/chat';
import { MESSAGE_TYPE } from '$lib/types/chat';
import { getChatConfig } from '$config/chat_server';
import { sseStore } from '$lib/server/chat/sse_store';
import { rateLimiter } from '$lib/server/chat/rate_limiter';
import { SSE_EVENT } from '$lib/types/sse';
import { CHAT_RATE_LIMIT_MAX_REQUESTS, CHAT_RATE_LIMIT_WINDOW_MS } from '$config';
import { XP_MESSAGE_MIN_LENGTH, XP_PER_MESSAGE, isMessageEligibleForXp } from '$config/experience';
import { isCharacterApproved } from '$lib/utils/character';
import { ERROR_MESSAGES } from '$config/messages';
import { ABILITY_ID_WILD_MAGIC } from '$config/abilities';

/**
 * GET /api/chat/[location_id]/messages
 * Retrieve paginated messages for a location
 */
export const GET: RequestHandler = async ({ params, url, locals }) => {
	if (!locals.user || !locals.session) {
		error(401, 'Non autenticato');
	}

	const location_id = parseInt(params.location_id);
	if (isNaN(location_id)) {
		error(400, 'Location ID non valido');
	}

	// Get query parameters
	const before_id_str = url.searchParams.get('before_id');
	const before_id = before_id_str ? parseInt(before_id_str) : undefined;

	if (before_id_str && isNaN(before_id!)) {
		error(400, 'before_id non valido');
	}

	// Admin-only flag to load the entire location history at once, bypassing
	// pagination and the history window.
	const load_all = url.searchParams.get('all') === 'true';

	if (load_all && !locals.user.is_admin) {
		error(403, 'Non autorizzato');
	}

	// Get config for pagination
	const config = getChatConfig();

	try {
		const chat_message_repository = getChatMessageRepository();

		// Fetch messages: full history for admins that requested it, otherwise the
		// standard paginated + history-limited page.
		const messages = load_all
			? await chat_message_repository.findAllByLocation(location_id)
			: await chat_message_repository.findByLocationPaginated(
					location_id,
					config.messages_per_page,
					before_id,
					config.history_hours
				);

		// Get current character info
		const character_id = locals.user.id;

		// Filter whisper messages based on permissions
		const filtered_messages = filterVisibleChatMessages(
			messages,
			character_id,
			locals.user.is_master
		);

		return json({
			success: true,
			data: {
				messages: filtered_messages,
				// When the full history was loaded there is nothing more to fetch.
				has_more: load_all ? false : messages.length === config.messages_per_page
			}
		});
	} catch (err) {
		console.error('Error fetching messages:', err);
		error(500, 'Errore durante il recupero dei messaggi');
	}
};

/**
 * POST /api/chat/[location_id]/messages
 * Create a new message in the chat
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user || !locals.session) {
		error(401, 'Non autenticato');
	}

	const location_id = parseInt(params.location_id);
	if (isNaN(location_id)) {
		error(400, 'Location ID non valido');
	}

	// Get current character
	const character_id = locals.user.id;
	if (!character_id) {
		error(400, 'Personaggio non trovato');
	}

	// Parse request body
	let form_data: SendMessageFormData;
	try {
		form_data = await request.json();
	} catch (err) {
		error(400, 'Dati della richiesta non validi');
	}

	// Rate limiting: only for PLAYER role (masters/admins unlimited)
	if (!locals.user.is_master) {
		const is_allowed = rateLimiter.check(
			character_id,
			location_id,
			CHAT_RATE_LIMIT_MAX_REQUESTS,
			CHAT_RATE_LIMIT_WINDOW_MS
		);

		if (!is_allowed) {
			const remaining = rateLimiter.getRemaining(
				character_id,
				location_id,
				CHAT_RATE_LIMIT_MAX_REQUESTS,
				CHAT_RATE_LIMIT_WINDOW_MS
			);
			error(
				429,
				`Rate limit superato. Puoi inviare massimo ${CHAT_RATE_LIMIT_MAX_REQUESTS} messaggi al minuto. Riprova tra qualche secondo.`
			);
		}
	}

	const character_repository = getCharacterRepository();
	const character = await character_repository.getPrivateCharacterById(character_id);
	if (!character) {
		error(400, 'Personaggio non trovato');
	}

	// Validate character approval status
	if (!isCharacterApproved(character)) {
		error(403, ERROR_MESSAGES.ERROR_CHAT_CHARACTER_NOT_APPROVED);
	}

	// Validate master note permission
	if (form_data.message_type === MESSAGE_TYPE.MASTER_NOTE && !locals.user.is_master) {
		error(403, 'Solo i master possono inviare note master');
	}

	// Validate wild magic cannot be whispered
	const has_wild_magic = form_data.dice_rolls?.some(
		(r) => r.ability_id === ABILITY_ID_WILD_MAGIC
	);
	const is_whispered =
		form_data.message_type === MESSAGE_TYPE.DICE_ROLL_ONLY_WHISPER ||
		(form_data.whisper_recipients && form_data.whisper_recipients.length > 0) ||
		form_data.is_master_group_whisper;
	if (has_wild_magic && is_whispered) {
		error(400, 'Non è possibile sussurrare un tiro di magia selvaggia');
	}

	// Validate message data
	const validation_result = await validateMessageFormData(
		form_data,
		character_id,
		location_id,
		locals.user.is_master
	);

	if (!validation_result.valid) {
		const error_messages = validation_result.errors.map((e) => e.message).join(', ');
		error(400, `Dati del messaggio non validi: ${error_messages}`);
	}

	const validated_data = validation_result.data!;

	try {
		// Process message with special strings and prepare data for creation
		const create_data = await processMessageForCreation(
			character_id,
			location_id,
			validated_data,
			locals.user.is_master
		);

		const chat_message_repository = getChatMessageRepository();
		const character_presence_repository = getCharacterPresenceRepository();

		// Create message in transaction
		const created_message = await chat_message_repository.create(create_data);

		if (!created_message) {
			error(500, 'Errore durante la creazione del messaggio');
		}

		// Auto-generate master_note for wild magic rolls
		const wild_magic_roll = created_message.dice_rolls?.find(
			(r: { ability_skill_name?: string | null; dice_roll_result: number }) => r.ability_skill_name === 'magia selvaggia'
		);

		let wild_magic_auto_message = null;
		if (wild_magic_roll) {
			try {
				const wild_magic_repo = getWildMagicRepository();
				const effect = await wild_magic_repo.getByRollNumber(wild_magic_roll.dice_roll_result);

				if (effect) {
					const auto_message_data: CreateChatMessageData = {
						location_id,
						character_id,
						message_type: MESSAGE_TYPE.MASTER_NOTE,
						message: `MAGIA SELVAGGIA:\n${effect.description}`
					};

					wild_magic_auto_message = await chat_message_repository.create(auto_message_data);
				}
			} catch (err) {
				console.error('Error generating wild magic auto-message:', err);
			}
		}

		// Update character presence activity
		await character_presence_repository.updateActivity(character_id, location_id);

		// Award XP for eligible message types with minimum length or longer
		if (
			validated_data.message &&
			isMessageEligibleForXp(validated_data.message_type, validated_data.message.length)
		) {
			try {
				const new_total_xp = await character_repository.addExperience(
					character_id,
					XP_PER_MESSAGE
				);

				// Notify character about XP gain via SSE
				await sseStore.broadcastToCharacters(
					location_id,
					[character_id],
					SSE_EVENT.XP_GAINED,
					{
						xp_gained: XP_PER_MESSAGE,
						new_total_xp,
						reason: `Azione più lunga di ${XP_MESSAGE_MIN_LENGTH} caratteri`
					}
				);
			} catch (err) {
				// Log error but don't fail the message creation
				console.error('Error awarding XP:', err);
			}
		}

		// Broadcast SSE event to connected clients
		// For whispers, only broadcast to sender and recipients
		if (
			validated_data.message_type === MESSAGE_TYPE.WHISPER ||
			validated_data.message_type === MESSAGE_TYPE.DICE_ROLL_ONLY_WHISPER
		) {
			const recipient_ids = validated_data.whisper_recipients || [];
			const character_ids_to_notify = [character_id, ...recipient_ids];

			await sseStore.broadcastToCharacters(
				location_id,
				character_ids_to_notify,
				SSE_EVENT.NEW_MESSAGE,
				{
					message: created_message
				}
			);
		} else {
			// Public or other message types - broadcast to all
			await sseStore.broadcast(location_id, SSE_EVENT.NEW_MESSAGE, {
				message: created_message
			});
		}

		// Broadcast wild magic auto-message after the main message
		if (wild_magic_auto_message) {
			await sseStore.broadcast(location_id, SSE_EVENT.NEW_MESSAGE, {
				message: wild_magic_auto_message
			});
		}

		return json({
			success: true,
			data: created_message
		});
	} catch (err: unknown) {
		console.error('Error creating message:', err);

		// Check if it's a validation error with specific message
		if (err instanceof Error && err.message.includes('non posseduto')) {
			error(400, err.message);
		}

		error(500, 'Errore durante la creazione del messaggio');
	}
};
