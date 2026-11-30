<script lang="ts">
    import { Button, FormGroup, Input, Label } from '@sveltestrap/sveltestrap';
    import { boardManager } from '$lib/managers/board_manager.svelte';
    import { BOARD_SECTION_TYPE, type BoardSectionType } from '$lib/types/board';
    import InputAutocomplete from '$components/ui/input_autocomplete.svelte';
    import type { MinimalCharacter } from '$lib/types/character';

    const manager = $derived({
        editing_section: boardManager.editing_section,
        sections: boardManager.sections,
        is_loading: boardManager.is_loading,
        current_view: boardManager.current_view,
        order_parent_id: boardManager.order_parent_id
    });

    const is_editing = $derived(manager.current_view === 'edit_section');

    let title = $state('');
    let section_type: BoardSectionType = $state(BOARD_SECTION_TYPE.MACROSECTION);
    let parent_id: number | null = $state(null);
    let available_characters: MinimalCharacter[] = $state([]);
    let selected_allowed_characters: MinimalCharacter[] = $state([]);
    let selected_moderators: MinimalCharacter[] = $state([]);
    let is_initialized = $state(false);

    /** Load all characters (id + name) from the minimal endpoint */
    const loadCharacters = async (): Promise<MinimalCharacter[]> => {
        try {
            const response = await fetch('/api/characters/minimal');
            if (!response.ok) return [];

            return await response.json() as MinimalCharacter[];
        } catch (err) {
            console.error('Error loading characters:', err);
            return [];
        }
    };

    /** Initialize form values from manager state */
    $effect(() => {
        if (is_initialized) return;
        is_initialized = true;

        const editing = boardManager.editing_section;
        const current = boardManager.current_view;
        const parent_override = boardManager.order_parent_id;

        const initialize = async () => {
            const characters = await loadCharacters();
            available_characters = characters;

            if (current === 'edit_section' && editing) {
                title = editing.title;
                section_type = editing.type;
                parent_id = editing.parent_id;

                // Pre-populate allowed characters
                if (editing.allowed_characters.length > 0) {
                    selected_allowed_characters = editing.allowed_characters.map(id => {
                        const char = characters.find(c => c.id === id);
                        return char ?? { id, name: `#${id}` };
                    });
                }

                // Pre-populate moderators
                if (editing.moderator_characters.length > 0) {
                    selected_moderators = editing.moderator_characters.map(c => ({
                        id: c.id,
                        name: c.name
                    }));
                }
            } else {
                // Creating new section - set defaults from context
                section_type = parent_override ? BOARD_SECTION_TYPE.SUBSECTION : BOARD_SECTION_TYPE.MACROSECTION;
                parent_id = parent_override ?? null;
            }
        };

        initialize();
    });

    /** Available macrosections for parent select */
    const available_parents = $derived(
        manager.sections.filter(s => s.type === BOARD_SECTION_TYPE.MACROSECTION)
    );

    /** Handle form submission */
    const handleSubmit = async () => {
        const trimmed_title = title.trim();
        if (!trimmed_title) return;

        if (is_editing && manager.editing_section) {
            await boardManager.updateSection(manager.editing_section.id, {
                title: trimmed_title,
                allowed_character_ids: selected_allowed_characters.map(c => c.id),
                moderator_character_ids: selected_moderators.map(c => c.id)
            });
        } else {
            await boardManager.createSection({
                type: section_type,
                parent_id: section_type === BOARD_SECTION_TYPE.SUBSECTION ? (parent_id ?? undefined) : undefined,
                title: trimmed_title,
                allowed_character_ids: selected_allowed_characters.map(c => c.id),
                moderator_character_ids: selected_moderators.map(c => c.id)
            });
        }
    };

    /** Handle cancel */
    const handleCancel = () => {
        boardManager.showSections();
    };
</script>

<div class="section-form" class:loading={manager.is_loading}>
    <h5>{is_editing ? 'Modifica Sezione' : 'Nuova Sezione'}</h5>

    <FormGroup>
        <Label>Titolo</Label>
        <Input type="text" bind:value={title} placeholder="Titolo della sezione" maxlength={200} />
    </FormGroup>

    {#if !is_editing}
        <FormGroup>
            <Label>Tipo</Label>
            <Input type="select" bind:value={section_type}>
                <option value={BOARD_SECTION_TYPE.MACROSECTION}>Macro Sezione</option>
                <option value={BOARD_SECTION_TYPE.SUBSECTION}>Sottosezione</option>
            </Input>
        </FormGroup>

        {#if section_type === BOARD_SECTION_TYPE.SUBSECTION}
            <FormGroup>
                <Label>Sezione Padre</Label>
                <Input type="select" bind:value={parent_id}>
                    <option value={null}>Seleziona...</option>
                    {#each available_parents as parent}
                        <option value={parent.id}>{parent.title}</option>
                    {/each}
                </Input>
            </FormGroup>
        {/if}
    {/if}

    <FormGroup>
        <Label>Personaggi con accesso (vuoto = tutti)</Label>
        <InputAutocomplete
            items={available_characters}
            search_field="name"
            display_field="name"
            unique_field="id"
            placeholder="Cerca personaggio..."
            bind:selected_items={selected_allowed_characters}
        />
    </FormGroup>

    <FormGroup>
        <Label>Moderatori</Label>
        <InputAutocomplete
            items={available_characters}
            search_field="name"
            display_field="name"
            unique_field="id"
            placeholder="Cerca moderatore..."
            bind:selected_items={selected_moderators}
        />
    </FormGroup>

    <div class="form-actions">
        <Button color="secondary" outline onclick={handleCancel}>Annulla</Button>
        <Button color="primary" onclick={handleSubmit} disabled={!title.trim() || manager.is_loading}>
            {is_editing ? 'Salva Modifiche' : 'Crea Sezione'}
        </Button>
    </div>
</div>

<style>
    .section-form {
        max-width: 600px;
        transition: opacity 0.2s;
    }

    .section-form.loading {
        opacity: 0.6;
        pointer-events: none;
    }

    .section-form h5 {
        margin-bottom: 1rem;
    }

    .form-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
        margin-top: 1rem;
    }
</style>
