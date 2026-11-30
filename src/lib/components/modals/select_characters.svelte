<script lang="ts">
    import { Button, ModalBody, ModalFooter, ModalHeader } from "@sveltestrap/sveltestrap";
    import type { ModalContext } from "$lib/types/view";
    import type { MinimalCharacter } from "$lib/types/character";
    import InputAutocomplete from "$components/ui/input_autocomplete.svelte";

    interface Props {
        characters: MinimalCharacter[];
        placeholder?: string;
        modal_context: ModalContext<MinimalCharacter[]>;
    }

    const { characters, placeholder, modal_context }: Props = $props();
    let selected_items: MinimalCharacter[] = $state([]);

    const handleConfirm = () => {
        modal_context.resolve(selected_items);
    };

    const handleCancel = () => {
        modal_context.reject();
    };
</script>

<ModalHeader toggle={handleCancel}>Seleziona Personaggi</ModalHeader>

<ModalBody>
    <InputAutocomplete
        id="whisper-recipients"
        name="whisper-recipients"
        class="toolbar-autocomplete"
        placeholder={placeholder || "Inserisci menzione per..."}
        items={characters}
        allow_duplicates={false}
        search_field="name"
        display_field="name"
        unique_field="id"
        show_on_focus={false}
        initial_items_count={5}
        bind:selected_items />
</ModalBody>

<ModalFooter>
    <Button color="secondary" onclick={handleCancel}>Annulla</Button>
    <Button color="primary" onclick={handleConfirm}>Conferma</Button>
</ModalFooter>
