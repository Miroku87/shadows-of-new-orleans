import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getBoardSectionRepository,
	getBoardThreadRepository,
	getBoardMessageRepository,
	getBoardReadStatusRepository
} from '$lib/database/repository_factory';
import { canViewSection, canViewThread } from '$lib/server/board/permissions';
import { validateCreateReplyPayload } from '$lib/server/board/validators';
import { sanitizeBoardHtml } from '$lib/server/board/html_sanitizer';
import { getBoardConfig } from '$lib/config/board_server';
import { BOARD_SECTION_TYPE, BOARD_THREAD_STATUS, BOARD_MESSAGE_STATUS, BOARD_SSE_EVENT } from '$lib/types/board';
import type { CreateReplyPayload, BoardSSENewMessageData } from '$lib/types/board';
import { boardSSEStore } from '$lib/server/board/sse_store';
import { getVisibleRecipientIds } from '$lib/server/board/notification_recipients';

/**
 * POST /api/board/threads/[id]/replies -- Create a reply in a thread
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const thread_id = parseInt(params.id);
		if (isNaN(thread_id) || thread_id <= 0) {
			return error(400, 'ID thread non valido');
		}

		const body = await request.json();
		const validation = validateCreateReplyPayload(body);
		if (!validation.valid) {
			return error(400, validation.error!);
		}

		const payload = body as CreateReplyPayload;
		const character_id = locals.user.id;
		const config = getBoardConfig();
		const thread_repo = getBoardThreadRepository();
		const section_repo = getBoardSectionRepository();
		const message_repo = getBoardMessageRepository();

		// Verify thread exists and is active
		const thread = await thread_repo.findById(thread_id);
		if (!thread || thread.status === BOARD_THREAD_STATUS.DELETED) {
			return error(404, 'Thread non trovato');
		}

		// Check visibility hierarchy
		const section = await section_repo.findById(thread.section_id);
		if (!section) {
			return error(404, 'Sezione non trovata');
		}

		const section_allowed = await section_repo.getAllowedCharacters(thread.section_id);
		const thread_allowed = await thread_repo.getAllowedCharacters(thread_id);

		let macro_allowed: number[] = [];
		if (section.type === BOARD_SECTION_TYPE.SUBSECTION && section.parent_id) {
			macro_allowed = await section_repo.getAllowedCharacters(section.parent_id);
		}

		if (!canViewThread(locals.user, thread_allowed, section_allowed, macro_allowed, character_id)) {
			return error(403, 'Non autorizzato a rispondere in questo thread');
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

		// Sanitize HTML
		const sanitized_html = sanitizeBoardHtml(payload.message, config.allowed_html_tags);

		// Create reply
		const message = await message_repo.create({
			thread_id,
			author_character_id: character_id,
			message_html: sanitized_html,
			quoted_message_id: payload.quoted_message_id ?? null,
			is_first_message: false
		});

		if (!message) {
			return error(500, 'Errore durante la creazione della risposta');
		}

		// Mark the reply as read for the author
		const read_status_repo = getBoardReadStatusRepository();
		await read_status_repo.markMessageRead(character_id, message.id, thread_id);

		// Broadcast SSE new_message event to connected characters who can view the thread
		const author_info = (await section_repo.getBoardCharacterInfoByIds([character_id]))[0] ?? null;
		const message_preview = sanitized_html.replace(/<[^>]*>/g, '').substring(0, 100);

		const sse_data: BoardSSENewMessageData = {
			thread_id,
			thread_title: thread.title,
			section_id: thread.section_id,
			message_id: message.id,
			author: author_info,
			message_preview
		};

		const recipient_ids = await getVisibleRecipientIds(character_id, {
			thread_allowed,
			section_allowed,
			macro_allowed
		});

		if (recipient_ids.length > 0) {
			boardSSEStore.broadcastToCharacters(
				recipient_ids,
				BOARD_SSE_EVENT.NEW_MESSAGE,
				sse_data as unknown as Record<string, unknown>
			).catch((err: Error) => {
				console.error('Error broadcasting board new reply SSE:', err);
			});
		}

		return json({ id: message.id }, { status: 201 });
	} catch (err) {
		console.error('Error creating board reply:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
