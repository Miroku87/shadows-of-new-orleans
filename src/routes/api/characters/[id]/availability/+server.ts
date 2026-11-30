import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { CharacterRepository } from '$lib/database';

/**
 * Updates user avability to play status
 */
export const PUT: RequestHandler = async ({ request, locals }) => {
    // Check authentication
    if (!locals.user || !locals.session) {
        return error(401, 'Non autorizzato');
    }

    try {
        const body: { available_to_play: boolean } = await request.json();

        if (body.available_to_play !== undefined && typeof body.available_to_play !== 'boolean') {
            return error(400, 'available_to_play deve essere un booleano');
        }

        const character_repo = new CharacterRepository();
        character_repo.setCharacterAvailability(locals.user.id, body.available_to_play);

        return json({ success: true });
    } catch (err) {
        console.error('Error updating character:', err);
        return error(500, (err as Error).message || 'Errore interno del server');
    }
}