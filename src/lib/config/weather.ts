import type { WeatherInfo } from "$lib/types/weather";

export const WEATHER_ICON_BASE_PATH = "/ui/icons/weather";
// The widget fills these icons with the light ink color, so in each SVG the
// filled shape is the lit part of the moon (not its shadow).
export const MOON_PHASES_ICON_BASE_PATH = "/ui/icons/moon_phases";

const MOON_PHASE_THRESHOLD = 0.0625;

export const MOON_PHASE_MAP: { max: number; handle: string; label: string }[] = [
    { max: MOON_PHASE_THRESHOLD, handle: "new_moon", label: "Luna nuova" },
    { max: MOON_PHASE_THRESHOLD * 3, handle: "waxing_crescent", label: "Falce crescente" },
    { max: MOON_PHASE_THRESHOLD * 5, handle: "first_quarter", label: "Primo quarto" },
    { max: MOON_PHASE_THRESHOLD * 7, handle: "waxing_gibbous", label: "Gibbosa crescente" },
    { max: MOON_PHASE_THRESHOLD * 9, handle: "full_moon", label: "Luna piena" },
    { max: MOON_PHASE_THRESHOLD * 11, handle: "waning_gibbous", label: "Gibbosa calante" },
    { max: MOON_PHASE_THRESHOLD * 13, handle: "third_quarter", label: "Ultimo quarto" },
    { max: MOON_PHASE_THRESHOLD * 15, handle: "waning_crescent", label: "Falce calante" },
];

export const WEATHER_CODE_MAP: Record<number, WeatherInfo> = {
    0: { description: "Cielo sereno", handle: "clear_sky" },
    1: { description: "Prevalentemente sereno", handle: "mainly_clear" },
    2: { description: "Parzialmente nuvoloso", handle: "partly_cloudy" },
    3: { description: "Coperto", handle: "overcast" },
    45: { description: "Nebbia", handle: "fog" },
    48: { description: "Nebbia con brina", handle: "rime_fog" },
    51: { description: "Pioggerella leggera", handle: "drizzle_light" },
    53: { description: "Pioggerella moderata", handle: "drizzle_moderate" },
    55: { description: "Pioggerella intensa", handle: "drizzle_dense" },
    56: { description: "Pioggerella gelata leggera", handle: "freezing_drizzle_light" },
    57: { description: "Pioggerella gelata intensa", handle: "freezing_drizzle_dense" },
    61: { description: "Pioggia leggera", handle: "rain_slight" },
    63: { description: "Pioggia moderata", handle: "rain_moderate" },
    65: { description: "Pioggia forte", handle: "rain_heavy" },
    66: { description: "Pioggia gelata leggera", handle: "freezing_rain_light" },
    67: { description: "Pioggia gelata forte", handle: "freezing_rain_heavy" },
    71: { description: "Nevicata leggera", handle: "snowfall_slight" },
    73: { description: "Nevicata moderata", handle: "snowfall_moderate" },
    75: { description: "Nevicata forte", handle: "snowfall_heavy" },
    77: { description: "Granuli di neve", handle: "snow_grains" },
    80: { description: "Rovesci leggeri", handle: "rain_showers_slight" },
    81: { description: "Rovesci moderati", handle: "rain_showers_moderate" },
    82: { description: "Rovesci violenti", handle: "rain_showers_violent" },
    85: { description: "Rovesci di neve leggeri", handle: "snow_showers_slight" },
    86: { description: "Rovesci di neve forti", handle: "snow_showers_heavy" },
    95: { description: "Temporale", handle: "thunderstorm" },
    96: { description: "Temporale con grandine leggera", handle: "thunderstorm_hail_light" },
    99: { description: "Temporale con grandine forte", handle: "thunderstorm_hail_heavy" },
};

export const SERVER_TIMEZONE = "Europe/Rome";

export const NEW_ORLEANS_LATITUDE = 29.9547;
export const NEW_ORLEANS_LONGITUDE = -90.0751;
export const NEW_ORLEANS_TIMEZONE = "America/Chicago";
export const OPEN_METEO_API_URL = "https://api.open-meteo.com/v1/forecast";
export const MOON_CYCLE_DAYS = 29.53058770576;
export const MOON_REFERENCE_DATE = new Date("2000-01-06T18:14:00Z");
export const MS_PER_DAY = 86400000;
