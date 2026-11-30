<script lang="ts">
    import {
        Button,
        Card,
        CardBody,
        Col,
        Input,
        Row,
        Icon,
        Spinner,
        Toast,
        ToastBody
    } from "@sveltestrap/sveltestrap";
    import type { Location } from "$lib/types/locations";
    import type { LocationMasterNote, UpdateLocationMasterNotesPayload } from "$lib/types/chat";
    import ImageInput from "$components/form/image_input.svelte";
    import LocationNoteEdit from "./location_note_edit.svelte";
    import { appStateManager } from "$lib/managers/app_state_manager.svelte";

    interface Props {
        location: Location;
        onsaved?: () => void;
    }

    const { location, onsaved }: Props = $props();

    // svelte-ignore state_referenced_locally
    let location_image_url = $state(
        location.image_url ? location.image_url : "/ui/icons/landscape-placeholder.svg"
    );
    // svelte-ignore state_referenced_locally
    let description = $state(location.description);
    // svelte-ignore state_referenced_locally
    let notes = $state<LocationMasterNote[]>(location.master_notes ?? []);
    let validation_errors = $state<Record<number, string>>({});
    let deleted_note_ids = $state<number[]>([]);
    let is_saving = $state(false);
    let show_success_toast = $state(false);

    /**
     * Adds a new empty note to the list
     */
    const addNote = () => {
        const new_note: LocationMasterNote = {
            id: -Date.now(), // Temporary negative ID for new notes
            location_id: location.id,
            note: "",
            character_id: 0, // Will be set by backend
            starts_at: new Date(),
            expires_at: null,
            created_at: new Date()
        };

        notes = [...notes, new_note];
    };

    /**
     * Removes a note from the list
     */
    const removeNote = (index: number) => {
        const note = notes[index];

        // If note has positive ID (existing note), track it for deletion
        if (note.id > 0) {
            deleted_note_ids = [...deleted_note_ids, note.id];
        }

        notes = notes.filter((_, i) => i !== index);
        // Clear validation error for this note
        delete validation_errors[index];
    };

    /**
     * Validates all notes
     */
    const validateNotes = (): boolean => {
        validation_errors = {};
        let is_valid = true;

        notes.forEach((note, index) => {
            // Check if note text is not empty
            if (!note.note.trim()) {
                validation_errors[index] = "Il testo della nota è obbligatorio";
                is_valid = false;
                return;
            }

            // Check if starts_at is valid
            if (!note.starts_at || isNaN(note.starts_at.getTime())) {
                validation_errors[index] = "La data di inizio è obbligatoria e deve essere valida";
                is_valid = false;
                return;
            }

            // Check if expires_at (if present) is after starts_at
            if (note.expires_at) {
                if (isNaN(note.expires_at.getTime())) {
                    validation_errors[index] = "La data di fine deve essere valida";
                    is_valid = false;
                    return;
                }

                console.log(note.expires_at, note.starts_at);

                if (note.expires_at <= note.starts_at) {
                    validation_errors[index] =
                        "La data di fine deve essere successiva alla data di inizio";
                    is_valid = false;
                    return;
                }
            }
        });

        return is_valid;
    };

    /**
     * Saves location changes including notes
     */
    const save = async () => {
        // Validate notes first
        if (!validateNotes()) {
            appStateManager.message = {
                title: "Errori nei campi compilati",
                text: Object.entries(validation_errors)
                    .map(([i, msg]) => `${i}: ${msg}`)
                    .join("\n"),
                type: "error"
            };
            return;
        }

        is_saving = true;
        show_success_toast = false;

        try {
            // 1. Save description and image (PATCH)
            const patch_response = await fetch(`/api/locations/${location.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                    description,
                    image_url:
                        location_image_url === "/ui/icons/landscape-placeholder.svg"
                            ? null
                            : location_image_url
                })
            });

            if (!patch_response.ok) {
                const error_data = await patch_response.json();
                appStateManager.message = {
                    text: error_data.message || "Errore durante il salvataggio delle informazioni",
                    type: "error"
                };
                return;
            }

            const updated_location = await patch_response.json();

            // 2. Save notes (PUT)
            const notes_to_create = notes.filter((n) => n.id < 0);
            const notes_to_update = notes.filter((n) => n.id > 0);

            const payload: UpdateLocationMasterNotesPayload = {
                notes_to_create,
                notes_to_update,
                notes_to_delete: deleted_note_ids
            };

            const put_response = await fetch(`/api/locations/${location.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify(payload)
            });

            if (!put_response.ok) {
                const error_data = await put_response.json();
                appStateManager.message = {
                    text: error_data.message || "Errore durante il salvataggio delle note",
                    type: "error"
                };
                return;
            }

            const updated_notes = await put_response.json();

            // 3. Update local data with responses
            description = updated_location.description;
            location_image_url =
                updated_location.image_url || "/ui/icons/landscape-placeholder.svg";
            notes = updated_notes;
            deleted_note_ids = [];

            // 4. Update location prop
            location.description = updated_location.description;
            location.image_url = updated_location.image_url;
            location.master_notes = updated_notes;

            // 5. Call onsaved callback to close edit mode
            if (onsaved) {
                onsaved();
            }

            // 6. Show success toast
            show_success_toast = true;
            setTimeout(() => {
                show_success_toast = false;
            }, 3000);
        } catch (err) {
            console.error("Error saving location:", err);
            appStateManager.message = {
                text: "Errore durante il salvataggio delle modifiche",
                type: "error"
            };
        } finally {
            is_saving = false;
        }
    };
</script>

<Row class="mt-3">
    <Col>
        <div class="d-flex justify-content-between align-items-center mb-3">
            <h2 class="mb-0">Eventi</h2>
            <Button color="info" size="sm" onclick={addNote}>
                <Icon name="plus-circle" />
                Aggiungi Evento
            </Button>
        </div>
        {#if notes.length === 0}
            <div class="text-center text-muted mt-3">
                <p>Nessun evento da mostrare.</p>
                <p class="small">Clicca su "Aggiungi Evento" per creare un nuovo evento.</p>
            </div>
        {:else}
            {#each notes as note, i}
                <Card class="mb-2">
                    <CardBody>
                        <LocationNoteEdit bind:note={notes[i]} onremove={() => removeNote(i)} />
                        {#if validation_errors[i]}
                            <div class="text-danger small mt-2">
                                <Icon name="exclamation-triangle-fill" />
                                {validation_errors[i]}
                            </div>
                        {/if}
                    </CardBody>
                </Card>
            {/each}
        {/if}
    </Col>
</Row>

<Row class="mt-3">
    <Col>
        <h2>Descrizione</h2>
        <Input type="textarea" name="description" bind:value={description} rows={10} />
    </Col>
</Row>

<Row class="mt-3">
    <Col>
        <h2>Immagine</h2>
        <ImageInput bind:value={location_image_url} />
    </Col>
</Row>

<Row class="mt-3">
    <Col class="d-flex justify-content-end gap-2">
        <Button color="success" onclick={save} disabled={is_saving}>
            {#if is_saving}
                <Spinner size="sm" class="me-2" />
                Salvataggio...
            {:else}
                Salva Modifiche
            {/if}
        </Button>
    </Col>
</Row>

<!-- Success Toast -->
<Toast isOpen={show_success_toast} class="success-toast">
    <ToastBody>
        <Icon name="check-circle-fill" class="me-2 text-success" />
        Modifiche salvate con successo
    </ToastBody>
</Toast>

<style>
    :global(.success-toast) {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 1050;
        min-width: 300px;
    }
</style>
