import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getAbilityRepository } from '$lib/database';
import { canManageAbilities } from '$lib/server/abilities/permissions';

/**
 * GET /api/abilities/[id]/usage -- Get info about characters using this ability (admin only)
 */
export const GET: RequestHandler = async ({ params, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		if (!canManageAbilities(locals.user)) {
			return error(403, 'Non autorizzato');
		}

		const ability_id = parseInt(params.id);
		if (isNaN(ability_id) || ability_id <= 0) {
			return error(400, 'ID abilita non valido');
		}

		const abilities_repo = getAbilityRepository();

		// Verify ability exists
		const ability = await abilities_repo.getAbilityById(ability_id);
		if (!ability) {
			return error(404, 'Abilita non trovata');
		}

		const usage_info = await abilities_repo.getAbilityUsageInfo(ability_id);
		return json(usage_info);
	} catch (err) {
		console.error('Error fetching ability usage:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
