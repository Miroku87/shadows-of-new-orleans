<script lang="ts">
    import { onMount } from "svelte";
    import {
        Button,
        Icon,
        ModalBody,
        ModalFooter,
        ModalHeader,
        FormGroup,
        Label,
        Input,
        Card,
        CardBody,
        Spinner
    } from "@sveltestrap/sveltestrap";
    import type { ModalContext } from "$lib/types/view";
    import type { CachedCharacter } from "$lib/types/character";
    import { ROLE_PLAYER } from "$lib/types/character";
    import { toastsManager } from "$lib/managers/toasts_manager.svelte";
    import { formatDateTimeIT, getNowDatetimeLocal } from "$lib/utils/dates";
    import InputAutocomplete from "$components/ui/input_autocomplete.svelte";

    interface Props {
        modal_context: ModalContext<void>;
    }

    const { modal_context }: Props = $props();

    let lock_state: {
        active: boolean;
        allow_masters?: boolean;
        allowed_characters?: Array<{ id: number; name: string }>;
        start_at?: string;
        reopen_at?: string | null;
    } | null = $state(null);

    let is_loading_lock = $state(true);
    let is_submitting = $state(false);

    let allow_masters = $state(false);
    let selected_characters: CachedCharacter[] = $state([]);
    let start_at_value = $state("");
    let reopen_at_value = $state("");

    let player_characters: CachedCharacter[] = $state([]);

    /**
     * Fetches current lock state from server
     */
    const fetchLockState = async () => {
        is_loading_lock = true;
        try {
            const response = await fetch("/api/admin/login-lock", { credentials: "include" });
            if (response.ok) {
                lock_state = await response.json();
            }
        } catch (err) {
            console.error("[AdminTools] Error fetching lock state:", err);
        } finally {
            is_loading_lock = false;
        }
    };

    /**
     * Fetches player characters for the autocomplete
     */
    const fetchPlayerCharacters = async () => {
        try {
            const response = await fetch("/api/characters/minimal", { credentials: "include" });
            if (response.ok) {
                const all_characters: CachedCharacter[] = await response.json();
                player_characters = all_characters.filter((c) => c.role === ROLE_PLAYER);
            }
        } catch (err) {
            console.error("[AdminTools] Error fetching characters:", err);
        }
    };

    onMount(() => {
        start_at_value = getNowDatetimeLocal();
        fetchLockState();
        fetchPlayerCharacters();
    });

    /**
     * Activates a new login lock
     */
    const handleActivateLock = async () => {
        if (!start_at_value) return;

        is_submitting = true;
        try {
            const response = await fetch("/api/admin/login-lock", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                    allow_masters,
                    allowed_character_ids: selected_characters.map((c) => c.id),
                    start_at: new Date(start_at_value).toISOString(),
                    reopen_at: reopen_at_value ? new Date(reopen_at_value).toISOString() : null
                })
            });

            if (!response.ok) {
                const data = await response.json();
                toastsManager.showToast(
                    data.message || "Errore durante l'attivazione del blocco.",
                    "error"
                );
                return;
            }

            toastsManager.showToast("Il blocco del login è stato attivato.", "success");
            allow_masters = false;
            selected_characters = [];
            start_at_value = getNowDatetimeLocal();
            reopen_at_value = "";
            await fetchLockState();
        } catch (err) {
            console.error("[AdminTools] Activate lock error:", err);
            toastsManager.showToast("Errore durante l'attivazione del blocco.", "error");
        } finally {
            is_submitting = false;
        }
    };

    /**
     * Deactivates the current login lock
     */
    const handleDeactivateLock = async () => {
        is_submitting = true;
        try {
            const response = await fetch("/api/admin/login-lock", {
                method: "DELETE",
                credentials: "include"
            });

            if (!response.ok) {
                toastsManager.showToast("Errore durante la riapertura del login.", "error");
                return;
            }

            toastsManager.showToast("Il login è stato riaperto.", "success");
            await fetchLockState();
        } catch (err) {
            console.error("[AdminTools] Deactivate lock error:", err);
        } finally {
            is_submitting = false;
        }
    };

    /**
     * Derives the lock status description text
     */
    let lock_status_text = $derived.by(() => {
        if (!lock_state?.active || !lock_state.start_at) return "";

        const start = new Date(lock_state.start_at);
        const now = new Date();
        const is_effective = start <= now;

        let text = is_effective
            ? `Blocco attivo dal ${formatDateTimeIT(lock_state.start_at)}`
            : `Blocco programmato per il ${formatDateTimeIT(lock_state.start_at)}`;

        if (lock_state.reopen_at) {
            text += ` fino al ${formatDateTimeIT(lock_state.reopen_at)}`;
        } else {
            text += " a tempo indeterminato";
        }

        return text;
    });
</script>

<ModalHeader toggle={() => modal_context.reject()}>Blocco Login</ModalHeader>
<ModalBody>
    {#if is_loading_lock}
        <div class="text-center py-3">
            <Spinner />
        </div>
    {:else if lock_state?.active}
        <Card class="mb-3">
            <CardBody>
                <p class="mb-2"><strong>{lock_status_text}</strong></p>
                <p class="mb-1 small">
                    <strong>Master autorizzati:</strong>
                    {lock_state.allow_masters ? "Si" : "No"}
                </p>
                {#if lock_state.allowed_characters && lock_state.allowed_characters.length > 0}
                    <p class="mb-0 small">
                        <strong>Personaggi autorizzati:</strong>
                        {lock_state.allowed_characters.map((c) => c.name).join(", ")}
                    </p>
                {/if}
            </CardBody>
        </Card>
        <Button
            color="success"
            onclick={handleDeactivateLock}
            disabled={is_submitting}
            class="d-flex align-items-center gap-2">
            {#if is_submitting}
                <Spinner size="sm" />
            {:else}
                <Icon name="unlock" />
            {/if}
            Riapri Login
        </Button>
    {:else}
        <FormGroup>
            <Label for="start_at">Data e ora di inizio</Label>
            <Input type="datetime-local" id="start_at" bind:value={start_at_value} />
        </FormGroup>

        <FormGroup>
            <Label for="reopen_at">Data e ora di riapertura (opzionale)</Label>
            <Input type="datetime-local" id="reopen_at" bind:value={reopen_at_value} />
            <small class="text-muted">Lascia vuoto per un blocco a tempo indeterminato</small>
        </FormGroup>

        <FormGroup>
            <Input
                type="checkbox"
                id="allow_masters"
                label="Consenti accesso ai Master"
                bind:checked={allow_masters} />
        </FormGroup>

        <FormGroup>
            <Label>Personaggi autorizzati (opzionale)</Label>
            <InputAutocomplete
                items={player_characters}
                search_field="name"
                display_field="name"
                unique_field="id"
                placeholder="Cerca personaggi..."
                bind:selected_items={selected_characters} />
        </FormGroup>

        <Button
            color="warning"
            onclick={handleActivateLock}
            disabled={is_submitting || !start_at_value}
            class="d-flex align-items-center gap-2">
            {#if is_submitting}
                <Spinner size="sm" />
            {:else}
                <Icon name="lock" />
            {/if}
            Attiva Blocco
        </Button>
    {/if}
</ModalBody>
<ModalFooter>
    <Button color="secondary" onclick={() => modal_context.reject()}>Chiudi</Button>
</ModalFooter>
