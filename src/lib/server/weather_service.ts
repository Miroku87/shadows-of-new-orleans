import { fetchWeatherApi } from "openmeteo";
import { getWeatherRepository } from '$lib/database/repository_factory';
import type { WeatherRecord, WeatherOverrideRequest, ItalianDateTime } from '$lib/types/weather';
import {
	NEW_ORLEANS_LATITUDE,
	NEW_ORLEANS_LONGITUDE,
	NEW_ORLEANS_TIMEZONE,
	OPEN_METEO_API_URL,
	MOON_CYCLE_DAYS,
	MOON_REFERENCE_DATE,
	MS_PER_DAY,
} from '$config/weather';
import { getItalianDateTime } from "$lib/utils/datetime";

const HOURS_PER_DAY = 24;
const WEATHER_CODE_INDEX = 0;
const TEMPERATURE_INDEX = 1;
const APPARENT_TEMPERATURE_INDEX = 2;
const WIND_SPEED_INDEX = 3;
const IS_DAY_INDEX = 4;

/**
 * Get the weather record for the current hour of yesterday.
 * If no record exists, fetches all 24 hours from the API and stores them.
 */
export const getWeatherForCurrentHour = async (): Promise<WeatherRecord | null> => {
	const italian_now = getItalianDateTime();
	const target_hour = buildTargetHour(italian_now);
	const repo = getWeatherRepository();

	const existing = await repo.findByRecordedAt(target_hour);
	if (existing) return existing;

	await fetchAndStoreYesterdayWeather(italian_now);

	return repo.findByRecordedAt(target_hour);
};

/**
 * Fetch yesterday's weather from Open-Meteo API and store all 24 hourly records.
 */
const fetchAndStoreYesterdayWeather = async (italian_now: ItalianDateTime): Promise<void> => {
	const yesterday = buildTargetHour(italian_now);
	const date_str = formatDateString(yesterday);

	const repo = getWeatherRepository();
	const day_start = new Date(`${date_str}T00:00:00Z`);
	const day_end = new Date(`${date_str}T23:59:59Z`);

	const already_exists = await repo.existsForDate(day_start, day_end);
	if (already_exists) return;

	let responses;
	try {
		responses = await fetchWeatherApi(OPEN_METEO_API_URL, {
			latitude: NEW_ORLEANS_LATITUDE,
			longitude: NEW_ORLEANS_LONGITUDE,
			hourly: ["weather_code", "temperature_2m", "apparent_temperature", "wind_speed_10m", "is_day"],
			start_date: date_str,
			end_date: date_str,
			timezone: NEW_ORLEANS_TIMEZONE,
		});
	} catch (err) {
		console.error('[Weather] Open-Meteo API request failed:', err instanceof Error ? err.message : err);
		return;
	}

	const response = responses?.[0];
	if (!response) {
		console.error('[Weather] Open-Meteo returned empty response');
		return;
	}

	const hourly = response.hourly();
	if (!hourly) {
		console.error('[Weather] Open-Meteo response has no hourly data');
		return;
	}

	const utc_offset_seconds = response.utcOffsetSeconds();

	const weather_codes = hourly.variables(WEATHER_CODE_INDEX)?.valuesArray();
	const temperatures = hourly.variables(TEMPERATURE_INDEX)?.valuesArray();
	const apparent_temps = hourly.variables(APPARENT_TEMPERATURE_INDEX)?.valuesArray();
	const wind_speeds = hourly.variables(WIND_SPEED_INDEX)?.valuesArray();
	const is_day_values = hourly.variables(IS_DAY_INDEX)?.valuesArray();

	if (!weather_codes || !temperatures || !apparent_temps || !wind_speeds || !is_day_values) {
		console.error('[Weather] Open-Meteo response missing expected hourly variables');
		return;
	}

	const moon_phase = calculateMoonPhase(yesterday);
	const created_at = new Date();

	const records = Array.from({ length: HOURS_PER_DAY }, (_, i) => ({
		weather_code: Math.round(weather_codes[i]),
		temperature: Math.round(temperatures[i] * 10) / 10,
		apparent_temperature: Math.round(apparent_temps[i] * 10) / 10,
		wind_speed: Math.round(wind_speeds[i] * 10) / 10,
		is_day: is_day_values[i] === 1,
		moon_phase,
		is_override: false,
		recorded_at: new Date(
			(Number(hourly.time()) + i * hourly.interval() + utc_offset_seconds) * 1000
		),
		created_at,
	}));

	await repo.insertMany(records);
};

/**
 * Override weather records for a date/hour range. Updates existing overrides, inserts new ones.
 */
export const overrideWeather = async (
	request: WeatherOverrideRequest
): Promise<{ updated: number; inserted: number }> => {
	const repo = getWeatherRepository();
	let updated = 0;
	let inserted = 0;

	const MS_PER_HOUR = 3600000;
	const start_ts = new Date(`${request.date_start}T${String(request.hour_start).padStart(2, '0')}:00:00Z`);
	const end_ts = new Date(`${request.date_end}T${String(request.hour_end).padStart(2, '0')}:00:00Z`);

	for (let current = new Date(start_ts); current <= end_ts; current = new Date(current.getTime() + MS_PER_HOUR)) {
		const moon_phase = calculateMoonPhase(current);
		const day_before = new Date(current.getTime() - MS_PER_DAY);

		const was_update = await repo.upsertOverride(day_before, {
			weather_code: request.weather_code,
			temperature: request.temperature,
			apparent_temperature: request.apparent_temperature,
			wind_speed: request.wind_speed,
			is_day: request.is_day,
			moon_phase,
		});

		if (was_update) {
			updated++;
		} else {
			inserted++;
		}
	}

	return { updated, inserted };
};

/**
 * Delete the current hour's override and all future overrides.
 */
export const deleteCurrentAndFutureOverrides = async (): Promise<number> => {
	const italian_now = getItalianDateTime();
	const target_hour = buildTargetHour(italian_now);
	const repo = getWeatherRepository();

	return repo.deleteOverridesFrom(target_hour);
};

/**
 * Calculate the moon phase for a given date as a value from 0 to 1.
 * 0 = new moon, 0.25 = first quarter, 0.5 = full moon, 0.75 = last quarter
 */
export const calculateMoonPhase = (date: Date): number => {
	const days_diff = (date.getTime() - MOON_REFERENCE_DATE.getTime()) / MS_PER_DAY;
	const phase = ((days_diff % MOON_CYCLE_DAYS) + MOON_CYCLE_DAYS) % MOON_CYCLE_DAYS / MOON_CYCLE_DAYS;
	return Math.round(phase * 1000) / 1000;
};

/**
 * Build the target datetime: yesterday at the same hour as now (Italian timezone).
 * Uses 'Z' suffix so the Date is timezone-agnostic (matches the "fake UTC" format
 * used by Open-Meteo recorded_at values in the database).
 */
const buildTargetHour = (italian_now: ItalianDateTime): Date => {
	const pad = (n: number): string => String(n).padStart(2, '0');
	const today = new Date(`${italian_now.year}-${pad(italian_now.month)}-${pad(italian_now.day)}T${pad(italian_now.hour)}:00:00Z`);
	return new Date(today.getTime() - MS_PER_DAY);
};

/** Format a Date as YYYY-MM-DD using UTC components */
const formatDateString = (date: Date): string => {
	const year = date.getUTCFullYear();
	const month = String(date.getUTCMonth() + 1).padStart(2, '0');
	const day = String(date.getUTCDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
};
