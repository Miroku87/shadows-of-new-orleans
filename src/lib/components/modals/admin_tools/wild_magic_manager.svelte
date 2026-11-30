<script lang="ts">
    import { onMount, tick } from "svelte";
    import { SvelteMap } from "svelte/reactivity";
    import {
        Alert,
        Button,
        Icon,
        Input,
        ModalBody,
        ModalFooter,
        ModalHeader,
        Spinner,
        Table
    } from "@sveltestrap/sveltestrap";
    import type { ModalContext } from "$lib/types/view";
    import type { WildMagicEffectInput } from "$lib/types/wild_magic";
    import { toastsManager } from "$lib/managers/toasts_manager.svelte";
    import { appStateManager } from "$lib/managers/app_state_manager.svelte";

    const MIN_ROLL_NUMBER = 1;
    const MAX_ROLL_NUMBER = 100;

    interface EffectRow extends WildMagicEffectInput {
        _key: number;
    }

    interface Props {
        modal_context: ModalContext<void>;
    }

    const { modal_context }: Props = $props();

    let next_key = 0;

    /**
     * Creates an effect row with a unique internal key
     */
    const createRow = (roll_number: number, description: string): EffectRow => ({
        roll_number,
        description,
        _key: next_key++
    });

    let effects: EffectRow[] = $state([]);
    let is_loading = $state(true);
    let is_saving = $state(false);
    let row_errors: SvelteMap<number, string> = $state(new SvelteMap());
    let general_error = $state("");
    let table_wrapper: HTMLDivElement | null = $state(null);

    /**
     * Fetches all wild magic effects from the server
     */
    const fetchEffects = async () => {
        is_loading = true;
        try {
            const response = await fetch("/api/admin/wild-magic", { credentials: "include" });
            if (!response.ok) {
                toastsManager.showToast("Errore durante il caricamento degli effetti.", "error");
                return;
            }

            const data = await response.json();
            effects = data.data.map((e: { roll_number: number; description: string }) =>
                createRow(e.roll_number, e.description)
            );
        } catch (err) {
            console.error("[WildMagicManager] Error fetching effects:", err);
            appStateManager.message = {
                type: "error",
                title: "Errore",
                text: "Errore di rete durante il caricamento."
            };
        } finally {
            is_loading = false;
        }
    };

    onMount(() => {
        fetchEffects();
    });

    /**
     * Validates all effects and populates row_errors
     */
    const validate = (): boolean => {
        const new_errors = new SvelteMap<number, string>();
        const seen_roll_numbers = new SvelteMap<number, number>();

        for (let i = 0; i < effects.length; i++) {
            const effect = effects[i];

            if (
                effect.roll_number < MIN_ROLL_NUMBER ||
                effect.roll_number > MAX_ROLL_NUMBER ||
                isNaN(effect.roll_number)
            ) {
                new_errors.set(
                    i,
                    `Gentile amministratore, ossequi. Mi duole disturbarla nel suo lavoro, ma il numero del dado dovrebbe essere gentilmente tra ${MIN_ROLL_NUMBER} e ${MAX_ROLL_NUMBER}. Scusi ancora.`
                );
                continue;
            }

            if (!effect.description || effect.description.trim().length === 0) {
                new_errors.set(
                    i,
                    "Gentile amministratore, ossequi. Mi duole disturbarla nel suo lavoro, ma la descrizione dovrebbe non essere vuota. La prego, riconsideri."
                );
                continue;
            }

            const duplicate_index = seen_roll_numbers.get(effect.roll_number);
            if (duplicate_index !== undefined) {
                new_errors.set(
                    i,
                    `Gentile amministratore, ossequi. Mi duole disturbarla nel suo lavoro, ma il numero ${effect.roll_number} sarebbe duplicato (visualizzi la riga ${duplicate_index + 1} cortesemente)`
                );
                if (!new_errors.has(duplicate_index)) {
                    new_errors.set(
                        duplicate_index,
                        `Gentile amministratore, ossequi. Mi duole disturbarla nel suo lavoro, ma il numero ${effect.roll_number} sarebbe duplicato. La prego di ricontrollare. Ma solo nel caso ne abbia desiderio.`
                    );
                }
                continue;
            }

            seen_roll_numbers.set(effect.roll_number, i);
        }

        row_errors = new_errors;
        general_error =
            new_errors.size > 0
                ? `Gentile amministratore, ossequi. Mi duole disturbarla nel suo lavoro, ma ci sarebbero ${new_errors.size} errori da correggere prima di poter salvare. La prego di ricontrollare. Ma solo nel caso ne abbia desiderio.`
                : "";

        return new_errors.size === 0;
    };

    /**
     * Saves all effects to the server
     */
    const handleSave = async () => {
        if (!validate()) {
            await tick();
            const first_error_row = document.querySelector(".wild-magic-row-error");
            if (first_error_row) {
                first_error_row.scrollIntoView({ behavior: "smooth", block: "center" });
            }
            return;
        }

        is_saving = true;
        try {
            const response = await fetch("/api/admin/wild-magic", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ effects })
            });

            if (!response.ok) {
                const data = await response.json();
                showErrorAndReload(data.message || "Errore durante il salvataggio.");
                return;
            }

            toastsManager.showToast(
                "Effetti della magia selvaggia salvati con successo.",
                "success"
            );
            general_error = "";
            row_errors = new SvelteMap();
            sortEffects();
        } catch (err) {
            showErrorAndReload(
                "Errore di rete durante il caricamento.",
                "[WildMagicManager] Error saving effects:",
                err
            );
        } finally {
            is_saving = false;
        }
    };

    /**
     * Sorts the effects by dice value
     */
    const sortEffects = () => {
        effects = effects.sort((e1, e2) => e1.roll_number - e2.roll_number);
    };

    /**
     * Shows an error and reload the effects
     */
    const showErrorAndReload = (text: string, log?: string, err?: unknown) => {
        if (log) console.error(log, err);
        appStateManager.message = {
            type: "error",
            title: "Errore",
            text
        };

        fetchEffects();
    };

    /**
     * Removes an effect at the given index
     */
    const removeEffect = (index: number) => {
        effects = effects.filter((_, i) => i !== index);
        row_errors = new SvelteMap();
        general_error = "";
    };

    /**
     * Adds a new effect with the first available roll number
     */
    const addEffect = async () => {
        const used_numbers = new Set(effects.map((e) => e.roll_number));
        let next_number = MIN_ROLL_NUMBER;
        while (used_numbers.has(next_number) && next_number <= MAX_ROLL_NUMBER) {
            next_number++;
        }

        if (next_number > MAX_ROLL_NUMBER) return;

        effects = [...effects, createRow(next_number, "")];

        if (table_wrapper) {
            await tick();
            table_wrapper.scrollTo({ top: table_wrapper.scrollHeight, behavior: "smooth" });
        }
    };

    /**
     * Updates the roll number of an effect at the given index
     */
    const updateRollNumber = (index: number, value: number) => {
        effects[index].roll_number = value;
    };

    /**
     * Updates the description of an effect at the given index
     */
    const updateDescription = (index: number, value: string) => {
        effects[index].description = value;
    };

    let can_add = $derived(effects.length < MAX_ROLL_NUMBER);
</script>

<ModalHeader toggle={() => modal_context.reject()}>Gestione Magia Selvaggia</ModalHeader>
<ModalBody>
    {#if is_loading}
        <div class="text-center py-3">
            <Spinner />
        </div>
    {:else}
        {#if general_error}
            <Alert color="danger" class="mb-3">
                <Icon name="exclamation-triangle-fill" />
                {general_error}
            </Alert>
        {/if}

        <div class="d-flex justify-content-between align-items-center mb-2">
            <span class="text-muted small">
                {effects.length} effetti configurati su {MAX_ROLL_NUMBER}
            </span>
            {#if can_add}
                <Button color="info" size="sm" onclick={addEffect}>
                    <Icon name="plus-circle" />
                    Aggiungi Effetto
                </Button>
            {/if}
        </div>

        {#if effects.length === 0}
            <div class="text-center text-muted py-3">
                <p>Nessun effetto configurato.</p>
                <p class="small">Clicca su "Aggiungi Effetto" per iniziare.</p>
            </div>
        {:else}
            <div class="wild-magic-table-wrapper" bind:this={table_wrapper}>
                <Table bordered hover size="sm">
                    <thead>
                        <tr>
                            <th class="col-d100">D100</th>
                            <th>Effetto</th>
                            <th class="col-actions">Azioni</th>
                        </tr>
                    </thead>
                    <tbody>
                        {#each effects as effect, index (effect._key)}
                            <tr class:wild-magic-row-error={row_errors.has(index)}>
                                <td class="col-d100">
                                    <Input
                                        type="number"
                                        min={MIN_ROLL_NUMBER}
                                        max={MAX_ROLL_NUMBER}
                                        value={effect.roll_number}
                                        invalid={row_errors.has(index)}
                                        oninput={(e) =>
                                            updateRollNumber(
                                                index,
                                                parseInt((e.target as HTMLInputElement).value) || 0
                                            )}
                                        class="roll-number-input" />
                                </td>
                                <td>
                                    <Input
                                        type="textarea"
                                        value={effect.description}
                                        invalid={row_errors.has(index) &&
                                            (!effect.description ||
                                                effect.description.trim().length === 0)}
                                        rows={2}
                                        oninput={(e) =>
                                            updateDescription(
                                                index,
                                                (e.target as HTMLTextAreaElement).value
                                            )} />
                                    {#if row_errors.has(index)}
                                        <small class="text-danger">{row_errors.get(index)}</small>
                                    {/if}
                                </td>
                                <td class="col-actions text-center">
                                    <Button
                                        color="danger"
                                        size="sm"
                                        class="btn-icon"
                                        outline
                                        onclick={() => removeEffect(index)}>
                                        <Icon name="trash-fill" />
                                    </Button>
                                </td>
                            </tr>
                        {/each}
                    </tbody>
                </Table>
            </div>
        {/if}
    {/if}
</ModalBody>
<ModalFooter>
    <Button
        color="primary"
        onclick={handleSave}
        disabled={is_saving || is_loading || effects.length === 0}>
        {#if is_saving}
            <Spinner size="sm" />
            Salvataggio...
        {:else}
            Salva
        {/if}
    </Button>
    <Button color="secondary" onclick={() => modal_context.reject()}>Chiudi</Button>
</ModalFooter>

<style>
    .wild-magic-table-wrapper {
        max-height: 60dvh;
        overflow-y: auto;
    }

    .col-d100 {
        width: 100px;
    }

    .col-actions {
        width: 80px;
    }

    :global(.wild-magic-row-error) {
        background-color: var(--blood-tint);
    }

    :global(.roll-number-input) {
        width: 80px;
    }
</style>
