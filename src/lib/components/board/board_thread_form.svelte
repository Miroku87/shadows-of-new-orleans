<script lang="ts">
    import { Button, FormGroup, Input, Label } from '@sveltestrap/sveltestrap';
    import { boardManager } from '$lib/managers/board_manager.svelte';
    import type { BoardMessageResponse } from '$lib/types/board';
    import BoardMessageForm from './board_message_form.svelte';
    import InputAutocomplete from '$components/ui/input_autocomplete.svelte';

    interface MinimalCharacterItem {
        id: number;
        name: string;
    }

    const manager = $derived({
        current_section: boardManager.current_section,
        current_thread: boardManager.current_thread,
        editing_thread_id: boardManager.editing_thread_id,
        is_loading: boardManager.is_loading,
        current_view: boardManager.current_view
    });

    const is_editing = $derived(manager.current_view === 'edit_thread');
    const is_moderator = $derived(
        manager.current_section
            ? boardManager.isModerator(manager.current_section)
            : (manager.current_thread?.is_moderator ?? false)
    );

    let title = $state('');
    let is_pinned = $state(false);
    let available_characters: MinimalCharacterItem[] = $state([]);
    let selected_allowed_characters: MinimalCharacterItem[] = $state([]);
    let initial_html = $state('');
    let form_populated = $state(false);

    /** Load available characters once on mount */
    $effect(() => {
        loadCharacters();
    });

    /** Populate form fields once when editing an existing thread */
    $effect(() => {
        if (form_populated || !is_editing || !manager.editing_thread_id || !manager.current_thread) {
            return;
        }

        const thread = manager.current_thread.thread;
        title = thread.title;
        is_pinned = thread.is_pinned;

        // Get first message HTML
        const first_message = manager.current_thread.messages.find(m => m.is_first_message);
        if (first_message) {
            initial_html = first_message.message_html;
        }

        // Pre-populate allowed characters (names resolved in the effect below)
        if (manager.current_thread.allowed_characters.length > 0) {
            selected_allowed_characters = manager.current_thread.allowed_characters.map(id => ({
                id,
                name: `#${id}`
            }));
        }

        form_populated = true;
    });

    /** Resolve pre-populated character names once the character list is loaded */
    $effect(() => {
        if (available_characters.length === 0) return;

        let needs_resolution = false;
        const resolved = selected_allowed_characters.map(selected => {
            if (selected.name !== `#${selected.id}`) return selected;
            const char = available_characters.find(c => c.id === selected.id);
            if (!char) return selected;
            needs_resolution = true;
            return char;
        });

        if (needs_resolution) {
            selected_allowed_characters = resolved;
        }
    });

    /** Load available characters */
    const loadCharacters = async () => {
        try {
            const response = await fetch('/api/characters/minimal');
            if (!response.ok) return;
            const data = await response.json();
            available_characters = (data as Array<{ id: number; name: string }>).map(c => ({
                id: c.id,
                name: c.name
            }));
        } catch (err) {
            console.error('Error loading characters:', err);
        }
    };

    /** Handle message form submit */
    const handleMessageSubmit = async (html: string) => {
        const trimmed_title = title.trim();
        if (!trimmed_title || !html) return;

        if (is_editing && manager.editing_thread_id) {
            await boardManager.updateThread(manager.editing_thread_id, {
                title: trimmed_title,
                message: html,
                is_pinned: is_moderator ? is_pinned : undefined,
                allowed_character_ids: is_moderator ? selected_allowed_characters.map(c => c.id) : undefined
            });
        } else if (manager.current_section) {
            await boardManager.createThread({
                section_id: manager.current_section.id,
                title: trimmed_title,
                message: html,
                is_pinned: is_moderator ? is_pinned : undefined,
                allowed_character_ids: is_moderator && selected_allowed_characters.length > 0
                    ? selected_allowed_characters.map(c => c.id)
                    : undefined
            });
        }
    };

    /** Handle cancel */
    const handleCancel = () => {
        if (is_editing && manager.editing_thread_id) {
            boardManager.showThreadDetail(manager.editing_thread_id);
        } else if (manager.current_section) {
            boardManager.showSectionDetail(manager.current_section);
        } else {
            boardManager.showSections();
        }
    };
</script>

<div class="thread-form" class:loading={manager.is_loading}>
    <h5>{is_editing ? 'Modifica Thread' : 'Nuovo Thread'}</h5>

    <FormGroup>
        <Label>Titolo</Label>
        <Input type="text" bind:value={title} placeholder="Titolo del thread" maxlength={200} />
    </FormGroup>

    {#if is_moderator}
        <FormGroup>
            <Label>
                <Input type="checkbox" bind:checked={is_pinned} />
                Fissa in alto
            </Label>
        </FormGroup>

        <FormGroup>
            <Label>Visibilità (vuoto = tutti)</Label>
            <InputAutocomplete
                items={available_characters}
                search_field="name"
                display_field="name"
                unique_field="id"
                placeholder="Cerca personaggio..."
                bind:selected_items={selected_allowed_characters}
            />
        </FormGroup>
    {/if}

    <FormGroup>
        <Label>{is_editing ? 'Contenuto' : 'Messaggio'}</Label>
        <BoardMessageForm
            onsubmit={handleMessageSubmit}
            {initial_html}
            is_loading={manager.is_loading}
            submit_label={is_editing ? 'Salva Modifiche' : 'Crea Thread'}
        />
    </FormGroup>

    <div class="form-actions">
        <Button color="secondary" outline onclick={handleCancel}>Annulla</Button>
    </div>
</div>

<style>
    .thread-form {
        max-width: 800px;
        margin: 0 auto;
        transition: opacity 0.2s;
    }

    .thread-form.loading {
        opacity: 0.6;
        pointer-events: none;
    }

    .thread-form h5 {
        margin-bottom: 1rem;
    }

    .form-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
    }
</style>
