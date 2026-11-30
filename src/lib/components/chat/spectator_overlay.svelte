<script lang="ts">
    import type { PrivateCharacter } from "$lib/types/character";
    import { chatSSEManager } from "./chat_sse_manager.svelte";

    interface Props {
        character: PrivateCharacter;
        location_id: number;
        other_location_name?: string | null;
        onParticipate?: () => void;
    }

    const { character, location_id, other_location_name, onParticipate }: Props = $props();

    let is_loading = $state(false);
    let error_message = $state<string | null>(null);

    // Handle participate button click
    const handleParticipate = async () => {
        is_loading = true;
        error_message = null;

        try {
            const response = await fetch(`/api/chat/${location_id}/participation`, {
                method: "PATCH",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    character_id: character.id
                })
            });

            if (!response.ok) {
                const error_data = await response.json().catch(() => ({}));
                throw new Error(
                    error_data.message || "Errore durante l'attivazione della partecipazione"
                );
            }

            // Update local state to reflect active participant status
            if (chatSSEManager) {
                // Reconnect with participate=true to update the state (force reconnect to update participation mode)
                chatSSEManager.connect(location_id, character.id, true, true);
            }

            // Call callback if provided
            if (onParticipate) {
                onParticipate();
            }
        } catch (err) {
            console.error("Error toggling participation:", err);
            error_message = err instanceof Error ? err.message : "Errore sconosciuto";
        } finally {
            is_loading = false;
        }
    };
</script>

<div class="spectator-overlay">
    <div class="overlay-backdrop"></div>
    <div class="overlay-content">
        <div class="overlay-text">
            <p>Sei in modalità spettatore</p>
            <p class="subtext">
                {#if other_location_name}
                    Clicca il pulsante per essere disconnesso da <b>{other_location_name}</b>
                    e partecipare attivamente a questa chat
                {:else}
                    Clicca il pulsante sottostante per partecipare attivamente alla chat
                {/if}
            </p>
        </div>

        {#if error_message}
            <div class="error-message">
                {error_message}
            </div>
        {/if}

        <button
            class="btn btn-primary participate-button"
            onclick={handleParticipate}
            disabled={is_loading}
            aria-label="Partecipa attivamente a questa chat">
            {#if is_loading}
                <span class="loading-spinner"></span>
                Attivazione in corso...
            {:else}
                Partecipa
            {/if}
        </button>
    </div>
</div>

<style>
    .spectator-overlay {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 1001;
        pointer-events: all;
        top: calc(2rem + 5px);
    }

    .overlay-backdrop {
        position: absolute;
        inset: 0;
        background: var(--scrim);
        backdrop-filter: blur(2px);
        pointer-events: all;
    }

    .overlay-content {
        position: relative;
        z-index: 1002;
        background: var(--surface);
        border: var(--stroke-hairline) solid var(--line);
        border-radius: var(--radius-md);
        padding: 1rem;
        text-align: center;
        box-shadow: var(--shadow-panel);
        max-width: 400px;
        pointer-events: all;
    }

    .overlay-text {
        margin-bottom: 1.5rem;
    }

    .overlay-text p {
        margin: 0.5rem 0;
        font-size: 1rem;
        color: var(--ink);
    }

    .subtext {
        font-size: 0.875rem;
        color: var(--ink-muted);
        font-style: italic;
    }

    .error-message {
        background: var(--blood-tint);
        color: var(--blood-text);
        padding: 0.75rem;
        border-radius: 4px;
        margin-bottom: 1rem;
        font-size: 0.875rem;
    }

    .participate-button {
        margin: 0 auto;
    }

    .loading-spinner {
        display: inline-block;
        width: 1rem;
        height: 1rem;
        border: 2px solid var(--line);
        border-top-color: currentColor;
        border-radius: 50%;
        animation: spin 0.6s linear infinite;
    }

    @keyframes spin {
        to {
            transform: rotate(360deg);
        }
    }
</style>
