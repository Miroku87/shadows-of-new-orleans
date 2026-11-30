import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getBoardThreadRepository,
	getBoardMessageRepository,
	getBoardReadStatusRepository
} from '$lib/database/repository_factory';
import { BOARD_THREAD_STATUS, BOARD_MESSAGE_STATUS } from '$lib/types/board';

/**
 * POST /api/board/threads/[id]/replies/[reply_id]/read -- Mark a single reply as read
 */
export const POST: RequestHandler = async ({ params, locals }) => {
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
		const thread_repo = getBoardThreadRepository();
		const message_repo = getBoardMessageRepository();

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

		const read_status_repo = getBoardReadStatusRepository();
		await read_status_repo.markMessageRead(character_id, reply_id, thread_id);

		return json({ success: true });
	} catch (err) {
		console.error('Error marking board reply as read:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
