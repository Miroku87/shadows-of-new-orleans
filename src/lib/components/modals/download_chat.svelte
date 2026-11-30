<script lang="ts">
    import {
        Button,
        ModalBody,
        ModalFooter,
        ModalHeader,
        Alert,
        Spinner,
        Icon,
        FormGroup,
        Label,
        Input
    } from "@sveltestrap/sveltestrap";
    import type { ModalContext } from "$lib/types/view";
    import type { SessionInfo } from "$lib/types/chat_export";
    import { onMount } from "svelte";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { getNowDatetimeLocal, toDatetimeLocal, formatDateTimeIT } from "$lib/utils/dates";

    interface Props {
        location_id: number;
        location_name: string;
        character_id: number;
        modal_context: ModalContext<void>;
    }

    const { location_id, location_name, character_id, modal_context }: Props = $props();

    let is_admin = $derived(characterManager.getCharacter()?.is_admin ?? false);

    let session_info: SessionInfo | null = $state(null);
    let is_loading_session = $state(true);
    let error_message = $state("");
    let custom_start_time = $state("");
    let custom_end_time = $state("");

    let can_download = $derived.by(() => {
        if (is_loading_session) return false;

        if (is_admin) {
            return custom_start_time !== "";
        }

        if (!session_info) return false;
        return session_info.allowed;
    });

    /** Fetches session detection info from the API */
    const fetchSessionInfo = async () => {
        is_loading_session = true;
        error_message = "";

        try {
            const response = await fetch(
                `/api/chat/${location_id}/export/session?character_id=${character_id}`
            );

            if (!response.ok) {
                error_message = "Errore nel rilevamento della sessione";
                return;
            }

            session_info = await response.json();

            if (is_admin && session_info?.allowed && session_info.session_start) {
                custom_start_time = toDatetimeLocal(session_info.session_start);
                custom_end_time = getNowDatetimeLocal();
            }
        } catch {
            error_message = "Errore di rete";
        } finally {
            is_loading_session = false;
        }
    };

    /** Validates the admin custom date range */
    const validateDateRange = (): boolean => {
        if (!custom_start_time) {
            error_message = "Seleziona una data e ora di inizio";
            return false;
        }

        const start = new Date(custom_start_time);
        const end = custom_end_time ? new Date(custom_end_time) : new Date();

        if (end <= start) {
            error_message = "La data di fine deve essere successiva a quella di inizio";
            return false;
        }

        error_message = "";
        return true;
    };

    /** Triggers a file download via a temporary anchor element */
    const triggerDownload = (url: string) => {
        const link = document.createElement("a");
        link.href = url;
        link.download = "";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        modal_context.resolve(undefined);
    };

    /** Downloads the chat as HTML file */
    const handleDownload = () => {
        if (!can_download) return;

        if (is_admin) {
            if (!validateDateRange()) return;

            const params = new URLSearchParams({
                start_time: new Date(custom_start_time).toISOString()
            });

            if (custom_end_time) {
                params.set("end_time", new Date(custom_end_time).toISOString());
            }

            triggerDownload(`/api/chat/${location_id}/export/html?${params.toString()}`);
            return;
        }

        const params = new URLSearchParams({
            start_time: session_info!.session_start!
        });

        triggerDownload(`/api/chat/${location_id}/export/html?${params.toString()}`);
    };

    /** Handle cancel action */
    const handleCancel = () => {
        modal_context.reject();
    };

    onMount(() => {
        fetchSessionInfo();
    });
</script>

<ModalHeader toggle={handleCancel}>Scarica Chat - {location_name}</ModalHeader>

<ModalBody>
    {#if error_message}
        <Alert color="danger">{error_message}</Alert>
    {/if}

    {#if is_loading_session}
        <div class="loading-container">
            <Spinner size="sm" />
            <span>Rilevamento sessione in corso...</span>
        </div>
    {:else if session_info && session_info.allowed}
        <Alert color="info" class="mb-0">
            <div class="session-details">
                <div>
                    <strong>Sessione rilevata</strong>
                </div>
                <div class="session-meta">
                    <span>
                        <Icon name="clock" />
                        Inizio: {formatDateTimeIT(session_info.session_start!)}
                    </span>
                </div>
                <div class="session-format-hint">
                    Il file HTML scaricato e apribile con qualsiasi browser, anche offline.
                </div>
            </div>
        </Alert>
    {:else if !is_admin}
        <Alert color="warning" class="mb-0">
            Non hai partecipato a nessuna sessione recente in questa location.
        </Alert>
    {/if}

    {#if is_admin && !is_loading_session}
        <div class="admin-date-range">
            <hr />
            <strong>Intervallo personalizzato</strong>
            <div class="row mt-2">
                <div class="col-6">
                    <FormGroup>
                        <Label for="start-time">Inizio</Label>
                        <Input type="datetime-local" id="start-time" bind:value={custom_start_time} />
                    </FormGroup>
                </div>
                <div class="col-6">
                    <FormGroup>
                        <Label for="end-time">Fine</Label>
                        <Input type="datetime-local" id="end-time" bind:value={custom_end_time} />
                        <small class="text-muted">Lascia vuoto per usare ora corrente</small>
                    </FormGroup>
                </div>
            </div>
        </div>
    {/if}
</ModalBody>

<ModalFooter>
    <Button color="secondary" onclick={handleCancel}>Annulla</Button>
    <Button color="primary" onclick={handleDownload} disabled={!can_download}>
        <Icon name="download" class="me-1" />
        Scarica HTML
    </Button>
</ModalFooter>

<style>
    .loading-container {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.75rem;
        padding: 2rem 0;
        color: var(--bs-secondary);
    }

    .session-details {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
    }

    .session-meta {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        font-size: 0.9rem;
    }

    .session-meta span {
        display: flex;
        align-items: center;
        gap: 0.4rem;
    }

    .session-format-hint {
        font-size: 0.8rem;
        opacity: 0.75;
        margin-top: 0.25rem;
    }

    .admin-date-range {
        margin-top: 1rem;
    }
</style>
