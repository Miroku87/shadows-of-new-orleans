import { json, error } from '@sveltejs/kit';
import { invalidateManualCache, getManual } from '$lib/server/game_manual_cache';
import type { RequestHandler } from './$types';

/** Invalidate and re-fetch the game manual cache (admin only) */
export const POST: RequestHandler = async ({ locals }) => {
    if (!locals.user?.is_admin) {
        return error(403, 'Accesso non autorizzato');
    }

    try {
        invalidateManualCache();
        const data = await getManual();

        return json({ ok: true, fetched_at: data.fetched_at });
    } catch (err) {
        console.error('Error refreshing game manual cache:', err);
        return error(500, 'Impossibile aggiornare il manuale di gioco');
    }
};
