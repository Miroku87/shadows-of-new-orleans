/**
 * Login lock management endpoints - activate, deactivate, and query login restrictions
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getLoginLockRepository } from '$lib/database/repository_factory';
import { CharacterRepository } from '$lib/database';
import { systemSSEStore } from '$lib/server/system/sse_store';
import { sseStore } from '$lib/server/chat/sse_store';
import { SYSTEM_SSE_EVENT } from '$lib/types/system_sse';
import type { LoginLockRequest } from '$lib/types/admin';

/**
 * GET /api/admin/login-lock
 * Returns the current login lock state with character names for allowed IDs
 */
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user?.is_admin) {
		return error(403, 'Accesso non autorizzato');
	}

	try {
		const lock_repo = getLoginLockRepository();
		const lock = await lock_repo.getActiveLock();

		if (!lock) {
			return json({ active: false });
		}

		// Resolve character names for allowed IDs
		let allowed_characters: Array<{ id: number; name: string }> = [];
		if (lock.allowed_character_ids.length > 0) {
			const character_repo = new CharacterRepository();
			const all_cached = await character_repo.getAllCached();
			const allowed_set = new Set(lock.allowed_character_ids);
			allowed_characters = all_cached
				.filter(c => allowed_set.has(c.id))
				.map(c => ({ id: c.id, name: c.name }));
		}

		return json({
			active: true,
			is_active: lock.is_active,
			allow_masters: lock.allow_masters,
			allowed_character_ids: lock.allowed_character_ids,
			allowed_characters,
			start_at: lock.start_at.toISOString(),
			reopen_at: lock.reopen_at?.toISOString() ?? null,
			locked_by: lock.locked_by,
			created_at: lock.created_at.toISOString(),
		});
	} catch (err) {
		console.error('[Admin] Get login lock error:', err);
		return json({ success: false, message: 'Errore nel recupero dello stato del blocco' }, { status: 500 });
	}
};

/**
 * POST /api/admin/login-lock
 * Activates a new login lock. If start_at is in the past/now, immediately enforces it.
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user?.is_admin) {
		return error(403, 'Accesso non autorizzato');
	}

	try {
		const body: LoginLockRequest = await request.json();

		const start_at = new Date(body.start_at);
		const reopen_at = body.reopen_at ? new Date(body.reopen_at) : null;

		// Validate dates
		if (isNaN(start_at.getTime())) {
			return error(400, 'Data di inizio non valida');
		}
		if (reopen_at && isNaN(reopen_at.getTime())) {
			return error(400, 'Data di riapertura non valida');
		}
		if (reopen_at && reopen_at <= start_at) {
			return error(400, 'La data di riapertura deve essere successiva alla data di inizio');
		}

		const lock_repo = getLoginLockRepository();

		const lock = await lock_repo.activateLock({
			allow_masters: body.allow_masters,
			allowed_character_ids: body.allowed_character_ids,
			start_at,
			reopen_at,
			locked_by: locals.user.id,
		});

		const now = new Date();

		// If start_at is now or in the past, immediately enforce
		if (start_at <= now) {
			await enforceLoginLock(lock_repo, locals.user.id);
		}

		console.log(`[Admin] Login lock activated by user ${locals.user.id}, start_at: ${start_at.toISOString()}`);

		return json({
			success: true,
			lock: {
				is_active: lock.is_active,
				allow_masters: lock.allow_masters,
				allowed_character_ids: lock.allowed_character_ids,
				start_at: lock.start_at.toISOString(),
				reopen_at: lock.reopen_at?.toISOString() ?? null,
				locked_by: lock.locked_by,
				created_at: lock.created_at.toISOString(),
			}
		});
	} catch (err) {
		console.error('[Admin] Activate login lock error:', err);
		return json({ success: false, message: 'Errore durante l\'attivazione del blocco' }, { status: 500 });
	}
};

/**
 * DELETE /api/admin/login-lock
 * Deactivates the current login lock
 */
export const DELETE: RequestHandler = async ({ locals }) => {
	if (!locals.user?.is_admin) {
		return error(403, 'Accesso non autorizzato');
	}

	try {
		const lock_repo = getLoginLockRepository();
		await lock_repo.deactivateLock();

		console.log(`[Admin] Login lock deactivated by user ${locals.user.id}`);

		return json({ success: true });
	} catch (err) {
		console.error('[Admin] Deactivate login lock error:', err);
		return json({ success: false, message: 'Errore durante la disattivazione del blocco' }, { status: 500 });
	}
};

/**
 * Enforces a login lock by disconnecting unauthorized users
 */
const enforceLoginLock = async (lock_repo: ReturnType<typeof getLoginLockRepository>, admin_id: number) => {
	const lock = await lock_repo.getActiveLock();
	if (!lock) return;

	const unauthorized_ids = await lock_repo.getUnauthorizedSessionCharacterIds(lock);
	if (unauthorized_ids.length === 0) return;

	// Broadcast force_refresh to unauthorized users
	await systemSSEStore.broadcastToCharacters(
		unauthorized_ids,
		SYSTEM_SSE_EVENT.FORCE_REFRESH,
		{}
	);

	// Delete their sessions
	await lock_repo.deleteSessionsForCharacters(unauthorized_ids);

	// Clear chat SSE for disconnected users
	sseStore.clearAll();

	console.log(`[Admin] Login lock enforced: ${unauthorized_ids.length} users disconnected`);
};
