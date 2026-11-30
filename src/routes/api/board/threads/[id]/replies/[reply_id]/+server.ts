import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getBoardSectionRepository,
	getBoardThreadRepository,
	getBoardMessageRepository
} from '$lib/database/repository_factory';
import { getEditDenialReason } from '$lib/server/board/permissions';
import { validateUpdateReplyPayload } from '$lib/server/board/validators';
import { sanitizeBoardHtml } from '$lib/server/board/html_sanitizer';
import { getBoardConfig } from '$lib/config/board_server';
import { BOARD_THREAD_STATUS, BOARD_MESSAGE_STATUS } from '$lib/types/board';
import type { UpdateReplyPayload } from '$lib/types/board';

/**
 * PATCH /api/board/threads/[id]/replies/[reply_id] -- Update a reply
 */
export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const thread_id = parseInt(params.id);
		const reply_id = parseInt(params.reply_id);
		if (isNaN(thread_id) || thread_id <= 0 || isNaN(reply_id) || reply_id <= 0) {
			return error(400, 'ID non valido');
		}

		const body = await request.json();
		const validation = validateUpdateReplyPayload(body);
		if (!validation.valid) {
			return error(400, validation.error!);
		}

		const payload = body as UpdateReplyPayload;
		const character_id = locals.user.id;
		const config = getBoardConfig();
		const message_repo = getBoardMessageRepository();
		const thread_repo = getBoardThreadRepository();
		const section_repo = getBoardSectionRepository();

		// Verify thread exists
		const thread = await thread_repo.findById(thread_id);
		if (!thread || thread.status === BOARD_THREAD_STATUS.DELETED) {
			return error(404, 'Thread non trovato');
		}

		// Verify message exists and belongs to this thread
		const message = await message_repo.findById(reply_id);
		if (!message || message.status === BOARD_MESSAGE_STATUS.DELETED) {
			return error(404, 'Risposta non trovata');
		}
		if (message.thread_id !== thread_id) {
			return error(400, 'La risposta non appartiene a questo thread');
		}
		if (message.is_first_message) {
			return error(400, 'Usare PUT /api/board/threads/[id] per modificare il primo messaggio');
		}

		// Check edit permission
		const effective_moderator_ids = await section_repo.getEffectiveModerators(thread.section_id);
		const denial_reason = getEditDenialReason(
			locals.user,
			{ author_character_id: message.author_character_id, created_at: message.created_at },
			character_id,
			effective_moderator_ids,
			config.edit_time_limit_seconds
		);

		if (denial_reason) {
			return error(403, denial_reason);
		}

		// Validate quoted message if provided
		if (payload.quoted_message_id) {
			const quoted = await message_repo.findById(payload.quoted_message_id);
			if (!quoted) {
				return error(404, 'Messaggio citato non trovato');
			}
			if (quoted.thread_id !== thread_id) {
				return error(400, 'Il messaggio citato non appartiene a questo thread');
			}
			if (quoted.status === BOARD_MESSAGE_STATUS.DELETED) {
				return error(400, 'Il messaggio citato è stato eliminato');
			}
		}

		// Sanitize HTML and update
		const sanitized_html = sanitizeBoardHtml(payload.message, config.allowed_html_tags);
		const update_data: Record<string, unknown> = { message_html: sanitized_html };

		if (payload.quoted_message_id !== undefined) {
			update_data.quoted_message_id = payload.quoted_message_id;
		}

		await message_repo.update(reply_id, update_data);

		return json({ success: true });
	} catch (err) {
		console.error('Error updating board reply:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};

/**
 * DELETE /api/board/threads/[id]/replies/[reply_id] -- Soft delete a reply
 */
export const DELETE: RequestHandler = async ({ params, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const thread_id = parseInt(params.id);
		const reply_id = parseInt(params.reply_id);
		if (isNaN(thread_id) || thread_id <= 0 || isNaN(reply_id) || reply_id <= 0) {
			return error(400, 'ID non valido');
		}

		const character_id = locals.user.id;
		const config = getBoardConfig();
		const message_repo = getBoardMessageRepository();
		const thread_repo = getBoardThreadRepository();
		const section_repo = getBoardSectionRepository();

		// Verify thread exists
		const thread = await thread_repo.findById(thread_id);
		if (!thread || thread.status === BOARD_THREAD_STATUS.DELETED) {
			return error(404, 'Thread non trovato');
		}

		// Verify message exists and belongs to this thread
		const message = await message_repo.findById(reply_id);
		if (!message || message.status === BOARD_MESSAGE_STATUS.DELETED) {
			return error(404, 'Risposta non trovata');
		}
		if (message.thread_id !== thread_id) {
			return error(400, 'La risposta non appartiene a questo thread');
		}
		if (message.is_first_message) {
			return error(400, 'Usare DELETE /api/board/threads/[id] per eliminare il thread');
		}

		// Check delete permission
		const effective_moderator_ids = await section_repo.getEffectiveModerators(thread.section_id);
		const denial_reason = getEditDenialReason(
			locals.user,
			{ author_character_id: message.author_character_id, created_at: message.created_at },
			character_id,
			effective_moderator_ids,
			config.edit_time_limit_seconds
		);

		if (denial_reason) {
			return error(403, denial_reason);
		}

		await message_repo.softDelete(reply_id);

		return json({ success: true });
	} catch (err) {
		console.error('Error deleting board reply:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
