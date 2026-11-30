<script lang="ts">
    import { weatherManager } from "$lib/managers/weather_manager.svelte";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import {
        WEATHER_ICON_BASE_PATH,
        MOON_PHASE_MAP,
        MOON_PHASES_ICON_BASE_PATH
    } from "$config/weather";
    import type { WeatherRecord, WeatherInfo } from "$lib/types/weather";
    import { asset } from "$app/paths";
    import { invalidateAll } from "$app/navigation";
    import SvgFile from "$components/ui/svg_file.svelte";
    import { Tooltip } from "@sveltestrap/sveltestrap";

    const LAST_MOON_PHASE_INDEX = MOON_PHASE_MAP.length - 1;

    let weather: WeatherRecord | null = $derived(weatherManager.getWeather());

    let weather_info = $derived(
        weather ? weatherManager.getWeatherInfo(weather.weather_code) : undefined
    );

    const day_night: string = $derived(weather ? (weather.is_day ? "Giorno" : "Notte") : "");

    /** Build the full path to the weather condition SVG */
    const getWeatherIconPath = (handle: string, is_day: boolean): string => {
        const suffix = is_day ? "day" : "night";
        return `${WEATHER_ICON_BASE_PATH}/${handle}_${suffix}.svg`;
    };

    /** Map a 0-1 moon phase value to the corresponding icon handle and label */
    const getMoonPhase = (phase: number): { handle: string; label: string } => {
        for (const entry of MOON_PHASE_MAP) {
            if (phase < entry.max) {
                return { handle: entry.handle, label: entry.label };
            }
        }
        return MOON_PHASE_MAP[LAST_MOON_PHASE_INDEX];
    };

    let moon = $derived(weather ? getMoonPhase(weather.moon_phase) : null);

    let character = $derived(characterManager.getCharacter());
    let can_override = $derived(character?.is_master || character?.is_admin || false);

    /** Open the weather override modal and refresh weather data on success */
    const handleWeatherClick = async () => {
        if (!can_override) return;

        try {
            await modalsManager.openModal("weather_override", "md", { current_weather: weather });
            await invalidateAll();
        } catch {
            // Modal was cancelled, no action needed
        }
    };


</script>

{#if !weather}
    {#if can_override}
        <button
            class="weather-widget weather-widget--unavailable weather-widget--clickable"
            aria-label="Meteo non disponibile — clicca per impostare"
            onclick={handleWeatherClick}>
            <SvgFile
                class="weather-icon"
                width="36px"
                height="36px"
                src={asset("/ui/icons/weather/not_available.svg")} />
            <span class="weather-unavailable-text">Meteo non disponibile</span>
        </button>
    {:else}
        <div class="weather-widget weather-widget--unavailable" role="status" aria-label="Meteo non disponibile">
            <SvgFile
                class="weather-icon"
                width="36px"
                height="36px"
                src={asset("/ui/icons/weather/not_available.svg")} />
            <span class="weather-unavailable-text">Meteo non disponibile</span>
        </div>
    {/if}
{:else if weather && weather_info && moon}
    {#if can_override}
        <button
            class="weather-widget weather-widget--clickable"
            id="weather-info"
            aria-label="Condizioni meteo — clicca per modificare"
            onclick={handleWeatherClick}>
            {@render weatherContent(weather, weather_info, moon)}
        </button>
    {:else}
        <div class="weather-widget" role="status" id="weather-info" aria-label="Condizioni meteo">
            {@render weatherContent(weather, weather_info, moon)}
        </div>
    {/if}
    <Tooltip target="weather-info" placement="top" theme="dark" animation={true}>
        {day_night}
        <br />
        Meteo: {weather_info.description}
        <br />
        Luna: {moon.label}
    </Tooltip>
{/if}

{#snippet weatherContent(w: WeatherRecord, info: WeatherInfo, m: { handle: string; label: string })}
    <SvgFile
        class="weather-icon"
        width="36px"
        height="36px"
        src={asset(getWeatherIconPath(info.handle, w.is_day))} />
    <div class="weather-data">
        <span class="weather-temp" title="Temperatura percepita">
            {w.apparent_temperature.toFixed(1)}°C
        </span>
    </div>
    <div class="wind-data">
        <SvgFile
            class="weather-icon"
            width="36px"
            height="36px"
            src={asset("/ui/icons/weather/wind.svg")} />
        <span class="weather-wind" title="Velocità del vento">
            {w.wind_speed.toFixed(0)} km/h
        </span>
    </div>
    <SvgFile
        class="moon-icon"
        width="36px"
        height="36px"
        src={asset(`${MOON_PHASES_ICON_BASE_PATH}/${m.handle}.svg`)} />
{/snippet}

<style>
    .weather-widget {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.5rem 0.75rem;
        margin: 0.5rem;
        max-height: 100px;
        color: var(--ink);
        font-size: 0.8rem;
        background-color: var(--ground-deep);
        border: 1px solid var(--bs-primary);
        border-radius: 0.375rem;
    }

    .weather-widget--clickable {
        cursor: pointer;
        transition: background-color 0.2s ease;
    }

    .weather-widget--clickable:hover,
    .weather-widget--clickable:focus-visible {
        background-color: var(--surface-raised);
        outline: var(--stroke-rule) solid var(--focus-ring);
        outline-offset: -2px;
    }

    .weather-widget :global(svg path),
    .weather-widget :global(svg rectangle),
    .weather-widget :global(svg circle) {
        fill: var(--ink);
    }

    :global(.weather-icon) {
        transform: scale(1.5);
    }

    :global(.moon-icon) {
        transform: scale(2.5);
    }

    .weather-data {
        display: flex;
        flex-direction: column;
        gap: 0.1rem;
        flex: 1;
        min-width: 0;
    }

    .weather-temp {
        font-weight: 600;
    }

    .weather-wind {
        opacity: 0.7;
        font-size: 0.7rem;
    }

    .weather-widget--unavailable {
        opacity: 0.6;
        gap: 1rem;
    }

    .weather-unavailable-text {
        font-size: 0.75rem;
        font-style: italic;
        opacity: 0.8;
    }
</style>
