/**
 * Public login lock status endpoint - returns lock info for the login form warning
 * Does NOT require authentication
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getLoginLockRepository } from '$lib/database/repository_factory';

/**
 * GET /api/admin/login-lock/status
 * Returns public info about the current login lock (no sensitive details)
 */
export const GET: RequestHandler = async () => {
	try {
		const lock_repo = getLoginLockRepository();
		const info = await lock_repo.getPublicLockInfo();
		return json(info);
	} catch (err) {
		console.error('[Admin] Get login lock status error:', err);
		return json({ is_locked: false, start_at: null, reopen_at: null });
	}
};
