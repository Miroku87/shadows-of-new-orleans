import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getAbilityRepository } from '$lib/database';
import { canManageAbilities } from '$lib/server/abilities/permissions';
import { validateUpdateAbilityPayload } from '$lib/server/abilities/validators';
import type { UpdateAbilityPayload } from '$lib/types/ability';

/**
 * Parse and validate the ability ID from route params
 */
const parseAbilityId = (raw: string): number | null => {
	const id = parseInt(raw);
	if (isNaN(id) || id <= 0) {
		return null;
	}
	return id;
};

/**
 * GET /api/abilities/[id] -- Get a single ability by ID
 */
export const GET: RequestHandler = async ({ params }) => {
	try {
		const ability_id = parseAbilityId(params.id);
		if (!ability_id) {
			return error(400, 'ID abilita non valido');
		}

		const abilities_repo = getAbilityRepository();
		const ability = await abilities_repo.getAbilityById(ability_id);

		if (!ability) {
			return error(404, 'Abilita non trovata');
		}

		return json(ability);
	} catch (err) {
		console.error('Error fetching ability:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};

/**
 * PUT /api/abilities/[id] -- Update an ability (admin only)
 */
export const PUT: RequestHandler = async ({ params, request, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		if (!canManageAbilities(locals.user)) {
			return error(403, 'Non autorizzato a gestire le abilita');
		}

		const ability_id = parseAbilityId(params.id);
		if (!ability_id) {
			return error(400, 'ID abilita non valido');
		}

		const abilities_repo = getAbilityRepository();

		// Verify ability exists
		const existing = await abilities_repo.getAbilityById(ability_id);
		if (!existing) {
			return error(404, 'Abilita non trovata');
		}

		const body = await request.json();

		const validation = validateUpdateAbilityPayload(body);
		if (!validation.valid) {
			return error(400, validation.error!);
		}

		const payload = body as UpdateAbilityPayload;

		// Check for duplicate name (excluding current ability)
		if (payload.name !== undefined) {
			const name_exists = await abilities_repo.abilityNameExistsExcluding(payload.name.trim(), ability_id);
			if (name_exists) {
				return error(409, `Un'abilita con il nome "${payload.name}" esiste gia`);
			}
			payload.name = payload.name.trim();
		}

		const updated = await abilities_repo.updateAbility(ability_id, payload);
		if (!updated) {
			return error(500, 'Errore durante l\'aggiornamento dell\'abilita');
		}

		return json(updated);
	} catch (err) {
		console.error('Error updating ability:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};

/**
 * PATCH /api/abilities/[id] -- Toggle ability active status (admin only)
 */
export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		if (!canManageAbilities(locals.user)) {
			return error(403, 'Non autorizzato a gestire le abilita');
		}

		const ability_id = parseAbilityId(params.id);
		if (!ability_id) {
			return error(400, 'ID abilita non valido');
		}

		const abilities_repo = getAbilityRepository();

		// Verify ability exists
		const existing = await abilities_repo.getAbilityById(ability_id);
		if (!existing) {
			return error(404, 'Abilita non trovata');
		}

		const body = await request.json();
		if (typeof body.is_active !== 'boolean') {
			return error(400, 'is_active deve essere un booleano');
		}

		if (body.is_active) {
			await abilities_repo.activateAbility(ability_id);
		} else {
			await abilities_repo.deactivateAbility(ability_id);
		}

		const updated = await abilities_repo.getAbilityById(ability_id);
		return json(updated);
	} catch (err) {
		console.error('Error toggling ability status:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
