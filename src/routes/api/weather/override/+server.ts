import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import type { WeatherOverrideRequest } from '$lib/types/weather';
import { overrideWeather, deleteCurrentAndFutureOverrides } from '$lib/server/weather_service';
import { WEATHER_CODE_MAP } from '$config/weather';

const MIN_HOUR = 0;
const MAX_HOUR = 23;
const MIN_TEMPERATURE = -50;
const MAX_TEMPERATURE = 60;
const MIN_WIND_SPEED = 0;
const MAX_WIND_SPEED = 300;

/** Validate override request body */
const validateRequest = (body: Record<string, unknown>): WeatherOverrideRequest | null => {
	const { weather_code, temperature, apparent_temperature, wind_speed, is_day, date_start, date_end, hour_start, hour_end } = body;

	if (typeof weather_code !== 'number' || !(weather_code in WEATHER_CODE_MAP)) return null;
	if (typeof temperature !== 'number' || temperature < MIN_TEMPERATURE || temperature > MAX_TEMPERATURE) return null;
	if (typeof apparent_temperature !== 'number' || apparent_temperature < MIN_TEMPERATURE || apparent_temperature > MAX_TEMPERATURE) return null;
	if (typeof wind_speed !== 'number' || wind_speed < MIN_WIND_SPEED || wind_speed > MAX_WIND_SPEED) return null;
	if (is_day !== null && typeof is_day !== 'boolean') return null;
	if (typeof date_start !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date_start)) return null;
	if (typeof date_end !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date_end)) return null;
	if (typeof hour_start !== 'number' || hour_start < MIN_HOUR || hour_start > MAX_HOUR) return null;
	if (typeof hour_end !== 'number' || hour_end < MIN_HOUR || hour_end > MAX_HOUR) return null;

	const start_ts = new Date(`${date_start}T${String(hour_start).padStart(2, '0')}:00:00Z`);
	const end_ts = new Date(`${date_end}T${String(hour_end).padStart(2, '0')}:00:00Z`);
	if (end_ts < start_ts) return null;

	return {
		weather_code,
		temperature,
		apparent_temperature,
		wind_speed,
		is_day,
		date_start,
		date_end,
		hour_start,
		hour_end,
	};
};

export const DELETE: RequestHandler = async ({ locals }) => {
	if (!locals.user || !locals.session) {
		return error(401, 'Non autorizzato');
	}

	if (!locals.user.is_master) {
		return error(403, 'Solo master e admin possono eliminare le sovrascritture meteo');
	}

	const deleted = await deleteCurrentAndFutureOverrides();

	return json({ deleted });
};

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user || !locals.session) {
		return error(401, 'Non autorizzato');
	}

	if (!locals.user.is_master) {
		return error(403, 'Solo master e admin possono sovrascrivere il meteo');
	}

	const body = await request.json();
	const validated = validateRequest(body);

	if (!validated) {
		return error(400, 'Dati non validi');
	}

	const result = await overrideWeather(validated);

	return json(result);
};
