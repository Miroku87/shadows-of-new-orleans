/**
 * Force logout endpoint - disconnects all users except the requesting admin
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { systemSSEStore } from '$lib/server/system/sse_store';
import { sseStore } from '$lib/server/chat/sse_store';
import { SYSTEM_SSE_EVENT } from '$lib/types/system_sse';
import { sql } from 'drizzle-orm';
import { database_connection } from '$lib/database/connection';

/**
 * POST /api/admin/force-logout
 * Forces logout of all users except the requesting admin.
 * Broadcasts force_refresh via system SSE, then deletes all other sessions.
 */
export const POST: RequestHandler = async ({ locals }) => {
	if (!locals.user?.is_admin) {
		return error(403, 'Accesso non autorizzato');
	}

	const admin_session_id = locals.session?.id;
	if (!admin_session_id) {
		return error(401, 'Sessione non valida');
	}

	try {
		// Broadcast force_refresh to all users except the admin
		await systemSSEStore.broadcastExcept(
			locals.user.id,
			SYSTEM_SSE_EVENT.FORCE_REFRESH,
			{}
		);

		// Delete all sessions except the admin's
		const db = database_connection.getDB();
		await db.execute(
			sql`DELETE FROM sessions WHERE id != ${admin_session_id}`
		);

		// Clear chat SSE connections (they'll be invalid after session deletion)
		sseStore.clearAll();

		console.log(`[Admin] Force logout executed by user ${locals.user.id}`);

		return json({ success: true });
	} catch (err) {
		console.error('[Admin] Force logout error:', err);
		return json({ success: false, message: 'Errore durante la disconnessione forzata' }, { status: 500 });
	}
};
