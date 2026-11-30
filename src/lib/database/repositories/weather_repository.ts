import { eq, and, between, gte } from 'drizzle-orm';
import { database_connection } from '../connection';
import { weather_records } from '../schema';
import type { WeatherRecord } from '$lib/types/weather';

/**
 * Repository for weather record operations
 */
export class WeatherRepository {
	private db: ReturnType<typeof database_connection.getDB>;

	constructor() {
		this.db = database_connection.getDB();
	}

	/**
	 * Find weather record for a specific hour, prioritizing overrides.
	 * When an override has is_day = null, falls back to the API record value.
	 */
	async findByRecordedAt(recorded_at: Date): Promise<WeatherRecord | null> {
		const override = await this.db
			.select()
			.from(weather_records)
			.where(
				and(
					eq(weather_records.recorded_at, recorded_at),
					eq(weather_records.is_override, true)
				)
			)
			.limit(1);

		if (override.length > 0) {
			const override_row = override[0];

			if (override_row.is_day === null) {
				const api_record = await this.findApiRecord(recorded_at);
				override_row.is_day = api_record?.is_day ?? false;
			}

			return this.mapToWeatherRecord(override_row);
		}

		const api_record = await this.findApiRecord(recorded_at);
		if (api_record) {
			return this.mapToWeatherRecord(api_record);
		}

		return null;
	}

	/** Find the original API (non-override) record for a specific hour */
	private async findApiRecord(recorded_at: Date): Promise<typeof weather_records.$inferSelect | null> {
		const rows = await this.db
			.select()
			.from(weather_records)
			.where(
				and(
					eq(weather_records.recorded_at, recorded_at),
					eq(weather_records.is_override, false)
				)
			)
			.limit(1);

		return rows[0] ?? null;
	}

	/**
	 * Find an existing override record for a specific hour
	 */
	async findOverrideByRecordedAt(recorded_at: Date): Promise<typeof weather_records.$inferSelect | null> {
		const rows = await this.db
			.select()
			.from(weather_records)
			.where(
				and(
					eq(weather_records.recorded_at, recorded_at),
					eq(weather_records.is_override, true)
				)
			)
			.limit(1);

		return rows[0] ?? null;
	}

	/**
	 * Check if API weather records already exist for a given date
	 */
	async existsForDate(date_start: Date, date_end: Date): Promise<boolean> {
		const rows = await this.db
			.select({ id: weather_records.id })
			.from(weather_records)
			.where(
				and(
					between(weather_records.recorded_at, date_start, date_end),
					eq(weather_records.is_override, false)
				)
			)
			.limit(1);

		return rows.length > 0;
	}

	/**
	 * Insert multiple weather records at once
	 */
	async insertMany(records: typeof weather_records.$inferInsert[]): Promise<void> {
		if (records.length === 0) return;
		await this.db.insert(weather_records).values(records);
	}

	/**
	 * Insert or update an override record for a specific hour
	 */
	async upsertOverride(
		recorded_at: Date,
		data: Omit<typeof weather_records.$inferInsert, 'id' | 'recorded_at' | 'is_override' | 'created_at'>
	): Promise<boolean> {
		const existing = await this.findOverrideByRecordedAt(recorded_at);

		if (existing) {
			await this.db
				.update(weather_records)
				.set({
					weather_code: data.weather_code,
					temperature: data.temperature,
					apparent_temperature: data.apparent_temperature,
					wind_speed: data.wind_speed,
					is_day: data.is_day,
					moon_phase: data.moon_phase,
				})
				.where(eq(weather_records.id, existing.id));
			return true;
		}

		await this.db.insert(weather_records).values({
			...data,
			recorded_at,
			is_override: true,
			created_at: new Date(),
		});
		return false;
	}

	/** Delete override records from a given hour onwards */
	async deleteOverridesFrom(from_date: Date): Promise<number> {
		const result = await this.db
			.delete(weather_records)
			.where(
				and(
					gte(weather_records.recorded_at, from_date),
					eq(weather_records.is_override, true)
				)
			);

		return result[0]?.affectedRows || 0;
	}

	/** Map a DB row to a WeatherRecord */
	private mapToWeatherRecord = (row: typeof weather_records.$inferSelect): WeatherRecord => ({
		weather_code: row.weather_code,
		temperature: row.temperature,
		apparent_temperature: row.apparent_temperature,
		wind_speed: row.wind_speed,
		is_day: row.is_day ?? false,
		moon_phase: row.moon_phase,
		is_override: row.is_override,
		recorded_at: row.recorded_at,
	});
}
