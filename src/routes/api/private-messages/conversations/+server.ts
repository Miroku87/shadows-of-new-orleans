/**
 * API endpoint for listing and creating private message conversations
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrivateMessageRepository } from '$lib/database/repositories/private_message_repository';
import {
	MIN_GROUP_NAME_LENGTH,
	MAX_GROUP_NAME_LENGTH,
	MIN_MESSAGE_LENGTH,
	MAX_MESSAGE_LENGTH,
	PRIVATE_MESSAGE_ALLOWED_HTML_TAGS
} from '$lib/config/private_messaging';
import type { PrivateMessageType, CreateConversationFormData } from '$lib/types/private_messages';
import { sanitizeHtml, htmlToPlainText } from '$lib/server/html_sanitizer';
import { STATUS_APPROVED } from '$lib/types/character';

/**
 * GET: List conversations for authenticated character
 */
export const GET: RequestHandler = async ({ url, locals }) => {
	// Auth check
	if (!locals.user || !locals.session) {
		return error(401, 'Non autorizzato');
	}

	// Get query parameters
	const type = (url.searchParams.get('type') ?? 'in_game') as PrivateMessageType;
	const search = url.searchParams.get('search') || undefined;
	const order = (url.searchParams.get('order') ?? 'desc') as 'asc' | 'desc';
	const limit = parseInt(url.searchParams.get('limit') ?? '20');
	const offset = parseInt(url.searchParams.get('offset') ?? '0');

	// Validate pagination
	if (isNaN(limit) || isNaN(offset) || limit < 1 || limit > 100 || offset < 0) {
		return error(400, 'Invalid pagination parameters');
	}

	// Validate type
	if (type !== 'in_game' && type !== 'off_game') {
		return error(400, 'Invalid message type');
	}

	try {
		const repo = new PrivateMessageRepository();

		// Get unread counts
		const unread_counts = await repo.getUnreadCountsByType(locals.user.id);

		// Get conversations
		const { conversations, total } = await repo.getConversationsForCharacter(
			locals.user.id,
			type,
			{
				limit,
				offset,
				search,
				order_direction: order
			}
		);

		return json({
			success: true,
			data: {
				conversations,
				total,
				unread_counts,
				pagination: {
					limit,
					offset,
					total
				}
			}
		});
	} catch (err) {
		console.error('Error fetching conversations:', err);
		return error(500, (err as Error).message || 'Errore interno');
	}
};

/**
 * POST: Create new conversation
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	// Auth check
	if (!locals.user || !locals.session) {
		return error(401, 'Non autorizzato');
	}


	try {
		const body = await request.json();

		// Validate inputs
		if (!body.type || !body.recipient_ids) {
			return error(400, 'Missing required fields');
		}

		if (body.type !== 'in_game' && body.type !== 'off_game') {
			return error(400, 'Invalid message type');
		}

		// Block non-approved characters from creating in_game conversations
		if (body.type === 'in_game') {
			const repo_check = new PrivateMessageRepository();
			const character_status = await repo_check.getCharacterStatus(locals.user.id);
			if (character_status !== STATUS_APPROVED) {
				return error(403, 'Solo personaggi approvati possono creare conversazioni In Gioco');
			}
		}

		if (!Array.isArray(body.recipient_ids) || body.recipient_ids.length === 0) {
			return error(400, 'At least one recipient is required');
		}

		// Validate all recipient IDs are valid numbers
		if (!body.recipient_ids.every((id: unknown) => typeof id === 'number' && id > 0)) {
			return error(400, 'Invalid recipient IDs');
		}

		// Check for self-recipient
		if (body.recipient_ids.includes(locals.user.id)) {
			return error(400, 'Cannot send message to yourself');
		}

		// Determine if it's a group (more than 1 recipient)
		const is_group = body.recipient_ids.length > 1;

		// Validate group_name for groups
		if (is_group) {
			if (!body.group_name) {
				return error(400, 'Group name is required for group conversations');
			}
			if (body.group_name.length < MIN_GROUP_NAME_LENGTH || body.group_name.length > MAX_GROUP_NAME_LENGTH) {
				return error(400, `Group name must be between ${MIN_GROUP_NAME_LENGTH} and ${MAX_GROUP_NAME_LENGTH} characters`);
			}
		}

		// Sanitize and validate the optional initial message against its plain text
		let sanitized_message: string | undefined = undefined;
		if (body.message !== undefined && body.message !== null) {
			sanitized_message = sanitizeHtml(body.message, PRIVATE_MESSAGE_ALLOWED_HTML_TAGS);
			const plain_text_length = htmlToPlainText(sanitized_message).length;
			if (plain_text_length < MIN_MESSAGE_LENGTH || plain_text_length > MAX_MESSAGE_LENGTH) {
				return error(400, `Message must be between ${MIN_MESSAGE_LENGTH} and ${MAX_MESSAGE_LENGTH} characters`);
			}
		}

		// Create conversation
		const repo = new PrivateMessageRepository();

		const conversation_data: CreateConversationFormData & { sender_id: number } = {
			type: body.type,
			group_name: is_group ? body.group_name : undefined,
			message: sanitized_message,
			recipient_ids: body.recipient_ids,
			sender_id: locals.user.id
		};

		const conversation = await repo.createConversation(conversation_data);

		return json(
			{
				success: true,
				data: conversation
			},
			{ status: 201 }
		);
	} catch (err) {
		console.error('Error creating conversation:', err);
		const error_msg = (err as Error).message;

		if (error_msg.includes('required') || error_msg.includes('invalid')) {
			return error(400, error_msg);
		}

		return error(500, error_msg || 'Errore interno');
	}
};
