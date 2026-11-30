// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { sseStore } from '$lib/server/chat/sse_store';
import { presenceStore } from '$lib/server/chat/presence_store';
import { getCharacterPresenceRepository, getCharacterRepository } from '$lib/database/repository_factory';
import { SSE_EVENT } from '$lib/types/sse';

const KEEP_ALIVE_INTERVAL = 30000; // 30 seconds

// Validates request parameters and returns parsed IDs
const validateRequestParams = (
	location_id_param: string | null,
	character_id_param: string | null,
	participate_param: string | null
) => {
	const location_id = parseInt(location_id_param || '');
	if (isNaN(location_id)) {
		throw error(400, 'Invalid location_id');
	}

	if (!character_id_param) {
		throw error(400, 'Missing character_id parameter');
	}

	const character_id = parseInt(character_id_param);
	if (isNaN(character_id)) {
		throw error(400, 'Invalid character_id');
	}

	const should_participate = participate_param === 'true';

	return { location_id, character_id, should_participate };
};

// Handles disconnection from other locations when character joins a new one
const handleDisconnectFromOtherLocations = async (character_id: number, new_location_id: number) => {
	const presence_repository = getCharacterPresenceRepository();

	// Get all locations where character is present in database
	const all_presences = await presence_repository.findAllByCharacter(character_id);
	const other_presences = all_presences.filter(p => p.location_id !== new_location_id);

	// Clean up each other location
	for (const presence of other_presences) {
		// Always broadcast CHARACTER_LEFT - other characters in the location need to know
		try {
			await sseStore.broadcast(presence.location_id, SSE_EVENT.CHARACTER_LEFT, { character_id });
		} catch (err) {
			console.error(`Error broadcasting CHARACTER_LEFT from location ${presence.location_id}:`, err);
		}

		// Clean up from database and memory
		try {
			await presence_repository.remove(presence.location_id, character_id);
		} catch (err) {
			console.error(`Error removing presence from location ${presence.location_id}:`, err);
		}
		presenceStore.remove(character_id, presence.location_id);
	}

	// Close active SSE connections
	const other_connections = sseStore.getCharacterConnectionsExcept(character_id, new_location_id);
	for (const conn of other_connections) {
		// Send force disconnect event to notify client before closing connection
		try {
			await sseStore.broadcast(conn.location_id, SSE_EVENT.FORCE_DISCONNECT, {
				character_id,
				reason: 'player_entered_another_location'
			});
		} catch (err) {
			console.error(`Error broadcasting FORCE_DISCONNECT to location ${conn.location_id}:`, err);
		}

		sseStore.markConnectionAsClosed(conn.connection_id);
		sseStore.removeConnection(conn.connection_id);
	}
};

// Handles connection as active participant (creates/updates DB record with the
// persistent participation flag set)
const handleConnectAsActiveParticipant = async (
	location_id: number,
	character_id: number,
	stream_connection_id: string
) => {
	// Sync with presenceStore
	presenceStore.syncWithSSE(character_id, location_id, stream_connection_id, new Date());

	// Upsert character presence in database, marking active participation so it
	// survives SSE reconnections and tab reopenings
	const presence_repository = getCharacterPresenceRepository();
	try {
		await presence_repository.upsert(location_id, character_id, stream_connection_id, true);
	} catch (err) {
		console.error('Error upserting character presence:', err);
	}

	// Broadcast JOIN only if this is the first connection
	const existing_connections = sseStore.getConnectionsByLocation(location_id)
		.filter(c => c.character_id === character_id && c.connection_id !== stream_connection_id);

	if (existing_connections.length === 0) {
		try {
			const character_repository = getCharacterRepository();
			const character = await character_repository.getPublicCharacterById(character_id);

			if (character) {
				await sseStore.broadcastWithSequence(location_id, SSE_EVENT.CHARACTER_JOINED, {
					character: {
						id: character.id,
						name: character.name,
						profile_thumbnail: character.profile_thumbnail
					}
				}, stream_connection_id);
			}
		} catch (err) {
			console.error('Error broadcasting character joined event:', err);
		}
	}
};

// Handles connection as spectator (no DB record, only SSE)
const handleConnectAsSpectator = async (
	location_id: number,
	character_id: number,
	stream_connection_id: string
) => {
	// Only sync with presenceStore, do NOT create DB record
	presenceStore.syncWithSSE(character_id, location_id, stream_connection_id, new Date());
	// Do NOT broadcast CHARACTER_JOINED
};

// Creates stream writer wrapper
const createStreamWriter = (controller: ReadableStreamDefaultController<Uint8Array>) => {
	return {
		write: async (data: Uint8Array) => {
			try {
				controller.enqueue(data);
			} catch (err) {
				console.error('Error enqueueing data:', err);
				throw err;
			}
		},
		close: () => {
			try {
				controller.close();
			} catch (err) {
				// Already closed
			}
		}
	} as WritableStreamDefaultWriter;
};

// Sends initial connected event to client
const sendConnectedEvent = async (
	writer: WritableStreamDefaultWriter,
	encoder: TextEncoder,
	stream_connection_id: string,
	is_spectator: boolean
) => {
	try {
		await writer.write(
			encoder.encode(
				`event: ${SSE_EVENT.CONNECTED}\ndata: ${JSON.stringify({
					connection_id: stream_connection_id,
					is_spectator
				})}\n\n`
			)
		);
	} catch (err) {
		console.error('Error sending connected event:', err);
	}
};

// Sets up keep-alive interval
const setupKeepAliveInterval = (writer: WritableStreamDefaultWriter, encoder: TextEncoder, cleanup: () => Promise<void>) => {
	return setInterval(async () => {
		try {
			await writer.write(
				encoder.encode(`event: ${SSE_EVENT.KEEP_ALIVE}\ndata: {}\n\n`)
			);
		} catch (err) {
			console.error('Error sending keep-alive:', err);
			cleanup();
		}
	}, KEEP_ALIVE_INTERVAL);
};

// Creates cleanup function for when client disconnects
const createCleanupFunction = (character_id: number, location_id: number, keep_alive_interval_ref: { value: ReturnType<typeof setInterval> | null }, stream_connection_id_ref: { value: string | null }) => {
	return async () => {
		if (keep_alive_interval_ref.value) {
			clearInterval(keep_alive_interval_ref.value);
			keep_alive_interval_ref.value = null;
		}

		if (stream_connection_id_ref.value) {
			const closing_connection_id = stream_connection_id_ref.value;

			sseStore.markConnectionAsClosed(closing_connection_id);
			presenceStore.disconnectCharacter(character_id, location_id);

			// Remove the closed connection first so the remaining-connection check
			// below does not count it
			sseStore.removeConnection(closing_connection_id);
			stream_connection_id_ref.value = null;

			const has_other_connections = sseStore.hasConnection(character_id, location_id);

			// When the last connection closes, drop the character from the live
			// "online" list (CHARACTER_LEFT). The DB presence record is NOT removed:
			// active participation is persistent and must survive transient network
			// drops and tab reopenings. It is cleared only on logout, on switching
			// location, or by the 12h inactivity cleanup job.
			if (!has_other_connections) {
				try {
					await sseStore.broadcastWithSequence(
						location_id,
						SSE_EVENT.CHARACTER_LEFT,
						{ character_id },
						closing_connection_id
					);
				} catch (err) {
					console.error('Error broadcasting character left event:', err);
				}
			}
		}
	};
};

/**
 * GET /api/chat/[location_id]/stream
 * Server-Sent Events endpoint for real-time chat updates
 *
 * Query parameters:
 * - character_id (required): The character ID
 * - participate (optional, default false): If 'true', character is active participant; if 'false' or missing, spectator mode
 */
export const GET: RequestHandler = async ({ params, url }) => {
	const { location_id, character_id, should_participate } = validateRequestParams(
		params.location_id,
		url.searchParams.get('character_id'),
		url.searchParams.get('participate')
	);

	// Security: Force participate=true for players (they cannot be spectators)
	const character_repository = getCharacterRepository();
	const character = await character_repository.getPrivateCharacterById(character_id);

	if (!character) {
		throw error(404, 'Character not found');
	}

	const is_player = character.role === 'player';

	// A master/admin who already chose to participate in this location keeps that
	// state across SSE reconnections and tab reopenings, even if the client
	// reconnects with participate=false. Persistent participation lives in the DB
	// record and is only cleared on logout, on switching location, or by the 12h
	// inactivity cleanup job.
	const presence_repository = getCharacterPresenceRepository();
	const existing_presence = await presence_repository.findByCharacterAndLocation(
		character_id,
		location_id
	);
	const is_persistent_participant = existing_presence?.is_active_participant === true;

	const forced_should_participate = is_player || should_participate || is_persistent_participant;

	const keep_alive_interval_ref = { value: null as ReturnType<typeof setInterval> | null };
	const stream_connection_id_ref = { value: null as string | null };
	const is_spectator_ref = { value: !forced_should_participate };

	const cleanup = createCleanupFunction(character_id, location_id, keep_alive_interval_ref, stream_connection_id_ref);

	// Create SSE stream
	const stream = new ReadableStream({
		async start(controller) {
			const encoder = new TextEncoder();
			const writer = createStreamWriter(controller);

			// Handle disconnection from other locations (only if joining as active participant)
			if (forced_should_participate) {
				await handleDisconnectFromOtherLocations(character_id, location_id);
			}

			// Add connection to store for new location
			stream_connection_id_ref.value = sseStore.addConnection({
				location_id,
				character_id,
				writer,
				connected_at: new Date()
			});

			// Handle connection based on mode
			if (forced_should_participate) {
				await handleConnectAsActiveParticipant(location_id, character_id, stream_connection_id_ref.value);
				is_spectator_ref.value = false;
			} else {
				await handleConnectAsSpectator(location_id, character_id, stream_connection_id_ref.value);
				is_spectator_ref.value = true;
			}

			// Send initial connected event with spectator flag
			await sendConnectedEvent(writer, encoder, stream_connection_id_ref.value, is_spectator_ref.value);

			// Setup keep-alive interval
			keep_alive_interval_ref.value = setupKeepAliveInterval(writer, encoder, cleanup);
		},
		cancel() {
			// This is called when the client disconnects
			cleanup();
		}
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/event-stream',
			'Cache-Control': 'no-cache',
			Connection: 'keep-alive'
		}
	});
};
