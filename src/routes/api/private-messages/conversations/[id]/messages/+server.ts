/**
 * API endpoint for getting and sending messages
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrivateMessageRepository } from '$lib/database/repositories/private_message_repository';
import { MIN_MESSAGE_LENGTH, MAX_MESSAGE_LENGTH, MESSAGES_PER_PAGE, PRIVATE_MESSAGE_ALLOWED_HTML_TAGS } from '$lib/config/private_messaging';
import { privateMessagingSSEStore } from '$lib/server/private_messaging/sse_store';
import { sanitizeHtml, htmlToPlainText } from '$lib/server/html_sanitizer';
import { STATUS_APPROVED } from '$lib/types/character';

/**
 * GET: Get messages for conversation
 */
export const GET: RequestHandler = async ({ params, url, locals }) => {
	if (!locals.user) {
		return error(401, 'Non autorizzato');
	}

	const conversation_id = parseInt(params.id);
	if (isNaN(conversation_id)) {
		return error(400, 'Invalid conversation ID');
	}

	const limit = parseInt(url.searchParams.get('limit') ?? MESSAGES_PER_PAGE.toString());
	const before_id = url.searchParams.get('before_id') ? parseInt(url.searchParams.get('before_id')!) : undefined;

	if (isNaN(limit) || limit < 1 || limit > 500) {
		return error(400, 'Invalid limit');
	}

	try {
		const repo = new PrivateMessageRepository();

		// Check if participant
		const is_participant = await repo.isParticipant(conversation_id, locals.user.id);
		if (!is_participant) {
			return error(403, 'Non sei partecipante di questa conversazione');
		}

		const messages = await repo.getMessages(conversation_id, locals.user.id, {
			limit,
			before_id
		});

		return json({
			success: true,
			data: {
				messages,
				has_more: messages.length === limit
			}
		});
	} catch (err) {
		console.error('Error fetching messages:', err);
		return error(500, (err as Error).message || 'Errore interno');
	}
};

/**
 * POST: Send new message
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		return error(401, 'Non autorizzato');
	}

	const conversation_id = parseInt(params.id);
	if (isNaN(conversation_id)) {
		return error(400, 'Invalid conversation ID');
	}

	try {
		const body = await request.json();

		if (!body.message) {
			return error(400, 'Message is required');
		}

		// Sanitize the rich-text HTML and validate length against the plain text
		const sanitized_message = sanitizeHtml(body.message, PRIVATE_MESSAGE_ALLOWED_HTML_TAGS);
		const plain_text_length = htmlToPlainText(sanitized_message).length;
		if (plain_text_length < MIN_MESSAGE_LENGTH || plain_text_length > MAX_MESSAGE_LENGTH) {
			return error(400, `Message must be between ${MIN_MESSAGE_LENGTH} and ${MAX_MESSAGE_LENGTH} characters`);
		}

		// Validate reply_to_message_id if provided
		if (body.reply_to_message_id && (typeof body.reply_to_message_id !== 'number' || body.reply_to_message_id < 1)) {
			return error(400, 'Invalid reply_to_message_id');
		}

		const repo = new PrivateMessageRepository();

		// Check if participant
		const is_participant = await repo.isParticipant(conversation_id, locals.user.id);
		if (!is_participant) {
			return error(403, 'Non sei partecipante di questa conversazione');
		}

		// Block non-approved characters from sending in_game messages
		const conversation_type = await repo.getConversationType(conversation_id);
		if (conversation_type === 'in_game') {
			const character_status = await repo.getCharacterStatus(locals.user.id);
			if (character_status !== STATUS_APPROVED) {
				return error(403, 'Solo personaggi approvati possono inviare messaggi In Gioco');
			}
		}

		// Send message
		const message = await repo.addMessage({
			conversation_id,
			sender_id: locals.user.id,
			message: sanitized_message,
			reply_to_message_id: body.reply_to_message_id
		});

		// Broadcast SSE events to all recipients (participants except sender)
		const participant_ids = await repo.getParticipantIds(conversation_id);
		const recipient_ids = participant_ids.filter(id => id !== locals.user!.id);

		for (const recipient_id of recipient_ids) {
			const unread_counts = await repo.getUnreadCountsByType(recipient_id);

			await privateMessagingSSEStore.broadcastToCharacter(recipient_id, 'new_message', {
				conversation_id,
				message,
				unread_counts
			});
		}

		return json(
			{
				success: true,
				data: message
			},
			{ status: 201 }
		);
	} catch (err) {
		console.error('Error sending message:', err);
		const error_msg = (err as Error).message;

		if (error_msg.includes('not found') || error_msg.includes('not a participant')) {
			return error(403, error_msg);
		}

		if (error_msg.includes('invalid') || error_msg.includes('required')) {
			return error(400, error_msg);
		}

		return error(500, error_msg || 'Errore interno');
	}
};
