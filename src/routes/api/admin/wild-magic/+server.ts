import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getWildMagicRepository } from '$lib/database/repository_factory';
import type { WildMagicEffectInput } from '$lib/types/wild_magic';

const MIN_ROLL_NUMBER = 1;
const MAX_ROLL_NUMBER = 100;
const REQUIRED_EFFECTS_COUNT = 100;

/**
 * GET /api/admin/wild-magic
 * Retrieve all wild magic effects ordered by roll number
 */
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user || !locals.session) {
		error(401, 'Non autenticato');
	}

	if (!locals.user.is_master) {
		error(403, 'Accesso non autorizzato');
	}

	try {
		const wild_magic_repository = getWildMagicRepository();
		const effects = await wild_magic_repository.getAll();

		return json({
			success: true,
			data: effects
		});
	} catch (err) {
		console.error('Error fetching wild magic effects:', err);
		error(500, 'Errore durante il recupero degli effetti');
	}
};

/**
 * PUT /api/admin/wild-magic
 * Replace all wild magic effects with a new set
 */
export const PUT: RequestHandler = async ({ request, locals }) => {
	if (!locals.user || !locals.session) {
		error(401, 'Non autenticato');
	}

	if (!locals.user.is_master) {
		error(403, 'Accesso non autorizzato');
	}

	let body: { effects: WildMagicEffectInput[] };
	try {
		body = await request.json();
	} catch {
		error(400, 'Gentile amministratore, ossequi. Mi duole disturbarla nel suo lavoro, ma i dati della richiesta non sarebbero validi');
	}

	if (!Array.isArray(body.effects)) {
		error(400, 'Il campo "effects" deve essere un array');
	}

	if (body.effects.length !== REQUIRED_EFFECTS_COUNT) {
		error(400, `Gentile amministratore, ossequi. Mi duole disturbarla nel suo lavoro, ma dovrebbero essere presenti esattamente ${REQUIRED_EFFECTS_COUNT} effetti, e ne ho ricevuti solo ${body.effects.length}`);
	}

	// Validate each effect
	const seen_roll_numbers = new Set<number>();
	const validation_errors: string[] = [];

	for (let i = 0; i < body.effects.length; i++) {
		const effect = body.effects[i];

		if (typeof effect.roll_number !== 'number' || Number.isNaN(effect.roll_number) || effect.roll_number < MIN_ROLL_NUMBER || effect.roll_number > MAX_ROLL_NUMBER) {
			validation_errors.push(`Riga ${i + 1}: il numero del dado deve essere tra ${MIN_ROLL_NUMBER} e ${MAX_ROLL_NUMBER}`);
		}

		if (!effect.description || effect.description.trim().length === 0) {
			validation_errors.push(`Riga ${i + 1} (D${effect.roll_number}): la descrizione non può essere vuota`);
		}

		if (seen_roll_numbers.has(effect.roll_number)) {
			validation_errors.push(`Riga ${i + 1}: il numero ${effect.roll_number} è duplicato`);
		}
		seen_roll_numbers.add(effect.roll_number);
	}

	if (validation_errors.length > 0) {
		error(400, validation_errors.join('\n'));
	}

	try {
		const wild_magic_repository = getWildMagicRepository();
		await wild_magic_repository.replaceAll(
			body.effects.map((e) => ({
				roll_number: e.roll_number,
				description: e.description.trim()
			}))
		);

		return json({ success: true });
	} catch (err) {
		console.error('Error saving wild magic effects:', err);
		error(500, 'Errore durante il salvataggio degli effetti');
	}
};
