import { json, error } from '@sveltejs/kit';
import { getManual } from '$lib/server/game_manual_cache';
import type { RequestHandler } from './$types';

/** Return the processed game manual HTML and section list */
export const GET: RequestHandler = async () => {
    try {
        const data = await getManual();
        return json(data);
    } catch (err) {
        console.error('Error fetching game manual:', err);
        return error(500, 'Impossibile caricare il manuale di gioco');
    }
};
