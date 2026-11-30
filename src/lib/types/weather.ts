export interface WeatherInfo {
    description: string;
    handle: string;
}

export interface WeatherRecord {
    weather_code: number;
    temperature: number;
    apparent_temperature: number;
    wind_speed: number;
    is_day: boolean;
    moon_phase: number;
    is_override: boolean;
    recorded_at: Date;
}

export interface WeatherOverrideRequest {
    weather_code: number;
    temperature: number;
    apparent_temperature: number;
    wind_speed: number;
    is_day: boolean | null;
    date_start: string;
    date_end: string;
    hour_start: number;
    hour_end: number;
}

export interface ItalianDateTime {
    year: number;
    month: number;
    day: number;
    hour: number;
}