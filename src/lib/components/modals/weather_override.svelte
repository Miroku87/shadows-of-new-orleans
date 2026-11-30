<script lang="ts">
    import {
        Button,
        ModalBody,
        ModalFooter,
        ModalHeader,
        Input,
        FormGroup,
        Label,
        Alert,
        Icon
    } from "@sveltestrap/sveltestrap";
    import type { ModalContext } from "$lib/types/view";
    import type { WeatherRecord, WeatherOverrideRequest } from "$lib/types/weather";
    import { WEATHER_CODE_MAP } from "$config/weather";
    import { toastsManager } from "$lib/managers/toasts_manager.svelte";
    import { getItalianDateString } from "$lib/utils/datetime";

    interface Props {
        current_weather?: WeatherRecord;
        modal_context: ModalContext<boolean>;
    }

    const { current_weather, modal_context }: Props = $props();

    const weather_codes = Object.entries(WEATHER_CODE_MAP).map(([code, info]) => ({
        code: Number(code),
        description: info.description
    }));

    /** Get the weather description for a code */
    const getWeatherDescription = (code: number): string => {
        return WEATHER_CODE_MAP[code]?.description ?? `Codice ${code}`;
    };

    let weather_code = $state(0);
    let temperature = $state(20);
    let apparent_temperature = $state(20);
    let wind_speed = $state(5);
    let is_day_option = $state("auto");
    let date_start = $state(getItalianDateString());
    let date_end = $state(getItalianDateString());
    let hour_start = $state(0);
    let hour_end = $state(23);
    let error_message = $state("");
    let is_submitting = $state(false);
    let is_deleting = $state(false);

    let is_busy = $derived(is_submitting || is_deleting);

    const hours = Array.from({ length: 24 }, (_, i) => i);

    /** Convert the is_day select value to the API type */
    const resolveIsDay = (): boolean | null => {
        if (is_day_option === "auto") return null;
        return is_day_option === "true";
    };

    /** Validate the form fields */
    const validate = (): boolean => {
        const start = new Date(`${date_start}T${String(hour_start).padStart(2, "0")}:00:00`);
        const end = new Date(`${date_end}T${String(hour_end).padStart(2, "0")}:00:00`);

        if (end < start) {
            error_message =
                "La data/ora di fine deve essere uguale o successiva a quella di inizio";
            return false;
        }
        error_message = "";
        return true;
    };

    /** Submit the override request */
    const handleConfirm = async () => {
        if (!validate()) return;

        is_submitting = true;
        error_message = "";

        const request: WeatherOverrideRequest = {
            weather_code,
            temperature,
            apparent_temperature,
            wind_speed,
            is_day: resolveIsDay(),
            date_start,
            date_end,
            hour_start,
            hour_end
        };

        try {
            const response = await fetch("/api/weather/override", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(request)
            });

            if (!response.ok) {
                const data = await response.json();
                error_message = data.message || "Errore durante il salvataggio";
                return;
            }

            const result = await response.json();

            if (result.updated > 0) {
                toastsManager.showToast(`Override aggiornati per ${result.updated} ore`, "info");
            }

            if (result.inserted > 0) {
                toastsManager.showToast(`Override creati per ${result.inserted} ore`, "success");
            }

            modal_context.resolve(true);
        } catch {
            error_message = "Errore di rete";
        } finally {
            is_submitting = false;
        }
    };

    /** Delete the current and future overrides */
    const handleDelete = async () => {
        is_deleting = true;
        error_message = "";

        try {
            const response = await fetch("/api/weather/override", {
                method: "DELETE"
            });

            if (!response.ok) {
                const data = await response.json();
                error_message = data.message || "Errore durante l'eliminazione";
                return;
            }

            const result = await response.json();
            toastsManager.showToast(`Override eliminati: ${result.deleted}`, "success");
            modal_context.resolve(true);
        } catch {
            error_message = "Errore di rete";
        } finally {
            is_deleting = false;
        }
    };

    /** Handle cancel action */
    const handleCancel = () => {
        modal_context.reject();
    };
</script>

<ModalHeader toggle={handleCancel}>Sovrascrittura Meteo</ModalHeader>

<ModalBody>
    {#if error_message}
        <Alert color="danger">{error_message}</Alert>
    {/if}

    {#if current_weather?.is_override}
        <Alert color="warning" class="current-override">
            <div class="current-override-content">
                <div class="current-override-info">
                    <strong>Sovrascrittura attiva</strong>
                    <span>
                        {getWeatherDescription(current_weather.weather_code)}
                        &mdash;
                        {current_weather.apparent_temperature.toFixed(1)}°C,
                        vento {current_weather.wind_speed.toFixed(0)} km/h
                    </span>
                </div>
                <button
                    class="delete-override-btn"
                    onclick={handleDelete}
                    disabled={is_busy}
                    aria-label="Elimina sovrascrittura corrente e future"
                    title="Elimina sovrascrittura corrente e future">
                    {#if is_deleting}
                        ...
                    {:else}
                        <Icon name="trash-fill" />
                    {/if}
                </button>
            </div>
        </Alert>
    {/if}

    <FormGroup>
        <Label for="weather-code">Condizione meteo</Label>
        <Input id="weather-code" type="select" bind:value={weather_code}>
            {#each weather_codes as entry (entry.code)}
                <option value={entry.code}>{entry.description}</option>
            {/each}
        </Input>
    </FormGroup>

    <div class="row">
        <div class="col-6">
            <FormGroup>
                <Label for="temperature">Temperatura (C)</Label>
                <Input id="temperature" type="number" bind:value={temperature} step={0.1} />
            </FormGroup>
        </div>
        <div class="col-6">
            <FormGroup>
                <Label for="apparent-temperature">Percepita (C)</Label>
                <Input
                    id="apparent-temperature"
                    type="number"
                    bind:value={apparent_temperature}
                    step={0.1} />
            </FormGroup>
        </div>
    </div>

    <div class="row">
        <div class="col-6">
            <FormGroup>
                <Label for="wind-speed">Vento (km/h)</Label>
                <Input id="wind-speed" type="number" bind:value={wind_speed} min={0} step={0.1} />
            </FormGroup>
        </div>
        <div class="col-6">
            <FormGroup>
                <Label for="is-day">Giorno/Notte</Label>
                <Input id="is-day" type="select" bind:value={is_day_option}>
                    <option value="auto">Automatico</option>
                    <option value="true">Giorno</option>
                    <option value="false">Notte</option>
                </Input>
            </FormGroup>
        </div>
    </div>

    <hr />

    <div class="row">
        <div class="col-6">
            <FormGroup>
                <Label for="date-start">Data inizio</Label>
                <Input id="date-start" type="date" bind:value={date_start} />
            </FormGroup>
        </div>
        <div class="col-6">
            <FormGroup>
                <Label for="date-end">Data fine</Label>
                <Input id="date-end" type="date" bind:value={date_end} />
            </FormGroup>
        </div>
    </div>

    <div class="row">
        <div class="col-6">
            <FormGroup>
                <Label for="hour-start">Ora inizio</Label>
                <Input id="hour-start" type="select" bind:value={hour_start}>
                    {#each hours as h (h)}
                        <option value={h}>{String(h).padStart(2, "0")}:00</option>
                    {/each}
                </Input>
            </FormGroup>
        </div>
        <div class="col-6">
            <FormGroup>
                <Label for="hour-end">Ora fine</Label>
                <Input id="hour-end" type="select" bind:value={hour_end}>
                    {#each hours as h (h)}
                        <option value={h}>{String(h).padStart(2, "0")}:00</option>
                    {/each}
                </Input>
            </FormGroup>
        </div>
    </div>
</ModalBody>

<ModalFooter>
    <Button color="secondary" onclick={handleCancel} disabled={is_busy}>Annulla</Button>
    <Button color="primary" onclick={handleConfirm} disabled={is_busy}>
        {#if is_submitting}
            Salvataggio...
        {:else}
            Conferma
        {/if}
    </Button>
</ModalFooter>

<style>
    .current-override-content {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
    }

    .current-override-info {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
    }

    .current-override-info span {
        font-size: 0.85rem;
    }

    .delete-override-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        background: none;
        border: none;
        color: var(--bs-danger);
        cursor: pointer;
        padding: 0.375rem;
        border-radius: 0.25rem;
        font-size: 1.1rem;
        transition: background-color 0.15s ease;
    }

    .delete-override-btn:hover:not(:disabled) {
        background-color: rgba(var(--bs-danger-rgb), 0.1);
    }

    .delete-override-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }
</style>
