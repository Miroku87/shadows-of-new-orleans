import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getChatMessageRepository } from '$lib/database/repository_factory';
import { SESSION_GAP_MINUTES } from '$lib/config/chat_export';

/**
 * GET /api/chat/[location_id]/export/session
 * Detect the current chat session start time and validate character participation
 */
export const GET: RequestHandler = async ({ params, url, locals }) => {
	if (!locals.user || !locals.session) {
		error(401, 'Non autenticato');
	}

	const location_id = parseInt(params.location_id);
	if (isNaN(location_id)) {
		error(400, 'Location ID non valido');
	}

	const character_id_str = url.searchParams.get('character_id');
	if (!character_id_str) {
		error(400, 'Parametro character_id mancante');
	}

	const character_id = parseInt(character_id_str);
	if (isNaN(character_id)) {
		error(400, 'character_id non valido');
	}

	const chat_message_repository = getChatMessageRepository();

	// Find the most recent session start (after the last big gap)
	let session_start = await chat_message_repository.findSessionStart(location_id, SESSION_GAP_MINUTES);

	// If no gap found, use the earliest message in the location
	if (!session_start) {
		session_start = await chat_message_repository.findEarliestMessageTime(location_id);
	}

	// No messages at all in this location
	if (!session_start) {
		return json({ allowed: false, session_start: null, message_count: 0 });
	}

	// Check if the character participated in this session
	const has_participated = await chat_message_repository.hasCharacterMessages(
		location_id,
		character_id,
		session_start
	);

	if (!has_participated) {
		return json({ allowed: false, session_start: null, message_count: 0 });
	}

	// Count messages in the session
	const message_count = await chat_message_repository.countByTimeRange(location_id, session_start);

	return json({
		allowed: true,
		session_start: session_start.toISOString(),
		message_count
	});
};
