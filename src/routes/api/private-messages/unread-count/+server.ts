/**
 * API endpoint for getting unread message counts
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrivateMessageRepository } from '$lib/database/repositories/private_message_repository';
import type { PrivateMessageType } from '$lib/types/private_messages';

/**
 * GET: Get unread counts
 */
export const GET: RequestHandler = async ({ url, locals }) => {
	if (!locals.user) {
		return error(401, 'Non autorizzato');
	}

	try {
		const repo = new PrivateMessageRepository();
		const counts = await repo.getUnreadCountsByType(locals.user.id);

		return json({
			success: true,
			data: counts
		});
	} catch (err) {
		console.error('Error fetching unread counts:', err);
		return error(500, (err as Error).message || 'Errore interno');
	}
};
