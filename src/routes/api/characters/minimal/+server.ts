import { json, error } from '@sveltejs/kit';
import { CharacterRepository } from '$lib/database';
import type { RequestHandler } from './$types';

/**
 * Returns all characters with id, name, and profile_thumbnail fields
 */
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user || !locals.session) {
		return error(401, 'Non autorizzato');
	}

	try {
		const repository = new CharacterRepository();
		const characters = await repository.getAllCached();
		return json(characters);
	} catch (err) {
		console.error('Error fetching minimal characters:', err);
		return error(500, 'Errore nel caricamento dei personaggi');
	}
};
