import { json, error } from '@sveltejs/kit';
import { getAbilityRepository } from '$lib/database';
import type { RequestHandler } from './$types';
import type { AbilitiesFilter, CreateAbilityPayload } from '$lib/types/ability';
import { canManageAbilities } from '$lib/server/abilities/permissions';
import { validateCreateAbilityPayload } from '$lib/server/abilities/validators';

export const GET: RequestHandler = async ({ url }) => {
	try {
		const abilities_repo = getAbilityRepository();
		const ids = url.searchParams.get('ids');

		if (ids && ids.split(",").length > 0) {
			const ids_int = ids.split(",").map(id => parseInt(id, 10)).filter(id => !isNaN(id));
			const abilities = await abilities_repo.getAbilityByIds(ids_int);
			return json(abilities);
		}

		// Build filter from query params
		const filter: AbilitiesFilter = {};
		const type = url.searchParams.get('type');
		const use_type = url.searchParams.get('use_type');
		const search = url.searchParams.get('search');
		const include_inactive = url.searchParams.get('include_inactive');

		if (type) filter.type = type as AbilitiesFilter['type'];
		if (use_type) filter.use_type = use_type as AbilitiesFilter['use_type'];
		if (search) filter.search = search;
		if (include_inactive === 'true') filter.include_inactive = true;

		return json(await abilities_repo.getAbilities(filter));
	} catch (err) {
		console.error('Error fetching abilities data:', err);
		return error(500, 'Errore interno del server');
	}
};

/**
 * POST /api/abilities -- Create a new ability (admin only)
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		if (!canManageAbilities(locals.user)) {
			return error(403, 'Non autorizzato a gestire le abilita');
		}

		const body = await request.json();

		const validation = validateCreateAbilityPayload(body);
		if (!validation.valid) {
			return error(400, validation.error!);
		}

		const abilities_repo = getAbilityRepository();
		const payload = body as CreateAbilityPayload;

		// Check for duplicate name
		const name_exists = await abilities_repo.abilityNameExists(payload.name.trim());
		if (name_exists) {
			return error(409, `Un\'abilita con il nome "${payload.name}" esiste gia`);
		}

		const ability = await abilities_repo.createAbility({
			...payload,
			name: payload.name.trim()
		});

		if (!ability) {
			return error(500, 'Errore durante la creazione dell\'abilita');
		}

		return json(ability, { status: 201 });
	} catch (err) {
		console.error('Error creating ability:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
