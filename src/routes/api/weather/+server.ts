import { json, error } from '@sveltejs/kit';
import { getWeatherForCurrentHour } from '$lib/server/weather_service';
import type { RequestHandler } from './$types';

/** GET /api/weather — returns the current-hour weather record */
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		error(401, 'Non autenticato');
	}

	const weather = await getWeatherForCurrentHour();

	if (!weather) {
		error(404, 'Dati meteo non disponibili');
	}

	return json(weather);
};
