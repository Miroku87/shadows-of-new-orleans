import type { WeatherRecord, WeatherInfo } from "$lib/types/weather";
import { WEATHER_CODE_MAP } from "$config/weather";
import { getItalianDateTime } from "$lib/utils/datetime";

const CHECK_INTERVAL_MS = 30_000;

/**
 * Singleton manager for weather state on the client side.
 * Receives data from the server via +layout.server.ts and auto-refreshes on hour change.
 */
class WeatherManager {
	private static instance: WeatherManager;
	private weather: WeatherRecord | null = $state(null);
	private last_fetched_hour: number | null = null;
	private interval_id: ReturnType<typeof setInterval> | null = null;

	private constructor() { }

	static getInstance = (): WeatherManager => {
		if (!WeatherManager.instance) {
			WeatherManager.instance = new WeatherManager();
		}
		return WeatherManager.instance;
	};

	/** Set weather data received from the server */
	setWeather = (record: WeatherRecord) => {
		this.weather = record;
		this.last_fetched_hour = getItalianDateTime().hour;
	};

	/** Get current weather record */
	getWeather = (): WeatherRecord | null => {
		return this.weather;
	};

	/** Look up weather info (description, handle, icon) for a given weather code */
	getWeatherInfo = (code: number): WeatherInfo | undefined => {
		return WEATHER_CODE_MAP[code];
	};

	/** Start periodic check — fetches new weather when the Italian hour changes */
	startAutoRefresh = () => {
		if (this.interval_id !== null) return;

		this.interval_id = setInterval(() => {
			this.checkAndRefresh();
		}, CHECK_INTERVAL_MS);
	};

	/** Stop periodic check */
	stopAutoRefresh = () => {
		if (this.interval_id === null) return;

		clearInterval(this.interval_id);
		this.interval_id = null;
	};

	/** Compare current Italian hour with last fetched hour; fetch if different */
	private checkAndRefresh = async () => {
		const current_hour = getItalianDateTime().hour;
		if (current_hour === this.last_fetched_hour) return;

		try {
			const response = await fetch("/api/weather");
			if (!response.ok) return;

			const data: WeatherRecord = await response.json();
			this.weather = data;
			this.last_fetched_hour = current_hour;
		} catch {
			// Network error — will retry on next interval
		}
	};
}

export const weatherManager = WeatherManager.getInstance();
