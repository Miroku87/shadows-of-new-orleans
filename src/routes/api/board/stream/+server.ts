/**
 * Server-Sent Events endpoint for board real-time updates
 */

import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { boardSSEStore } from '$lib/server/board/sse_store';

const KEEP_ALIVE_INTERVAL = 30000; // 30 seconds

/**
 * Creates stream writer wrapper from a ReadableStream controller
 */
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
			} catch {
				// Already closed
			}
		}
	} as WritableStreamDefaultWriter;
};

/**
 * Sends initial connected event to client
 */
const sendConnectedEvent = async (
	writer: WritableStreamDefaultWriter,
	encoder: TextEncoder,
	connection_id: string
) => {
	try {
		await writer.write(
			encoder.encode(
				`event: connected\ndata: ${JSON.stringify({ connection_id })}\n\n`
			)
		);
	} catch (err) {
		console.error('Error sending board connected event:', err);
	}
};

/**
 * Sets up keep-alive interval
 */
const setupKeepAliveInterval = (
	writer: WritableStreamDefaultWriter,
	encoder: TextEncoder,
	cleanup: () => void
) => {
	return setInterval(async () => {
		try {
			await writer.write(encoder.encode(':\n\n'));
		} catch (err) {
			console.error('Error sending board keep-alive:', err);
			cleanup();
		}
	}, KEEP_ALIVE_INTERVAL);
};

/**
 * Creates cleanup function for when client disconnects
 */
const createCleanupFunction = (
	keep_alive_interval_ref: { value: ReturnType<typeof setInterval> | null },
	connection_id_ref: { value: string | null }
) => {
	return () => {
		if (keep_alive_interval_ref.value) {
			clearInterval(keep_alive_interval_ref.value);
			keep_alive_interval_ref.value = null;
		}

		if (connection_id_ref.value) {
			boardSSEStore.removeConnection(connection_id_ref.value);
			connection_id_ref.value = null;
		}
	};
};

/**
 * GET /api/board/stream
 * Server-Sent Events endpoint for real-time board updates
 *
 * Authentication: Required (session)
 * Returns: SSE stream with events:
 *   - new_message: When a new thread or reply is created
 *   - unread_count_update: When unread counts change
 */
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return error(401, 'Non autorizzato');
	}

	const character_id = locals.user.id;
	const keep_alive_interval_ref = { value: null as ReturnType<typeof setInterval> | null };
	const connection_id_ref = { value: null as string | null };

	const cleanup = createCleanupFunction(keep_alive_interval_ref, connection_id_ref);

	const stream = new ReadableStream({
		async start(controller) {
			const encoder = new TextEncoder();
			const writer = createStreamWriter(controller);

			connection_id_ref.value = boardSSEStore.addConnection(character_id, writer);

			await sendConnectedEvent(writer, encoder, connection_id_ref.value);

			keep_alive_interval_ref.value = setupKeepAliveInterval(writer, encoder, cleanup);
		},
		cancel() {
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
