<script lang="ts">
    import { Button, ModalBody, ModalFooter, ModalHeader } from "@sveltestrap/sveltestrap";
    import type { Location } from "$lib/types/locations";
    import type { ModalContext } from "$lib/types/view";
    import LocationInfoView from "./location_info_view.svelte";
    import LocationInfoEdit from "./location_info_edit.svelte";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import type { PrivateCharacter } from "$lib/types/character";

    interface Props {
        location: Location;
        modal_context: ModalContext;
    }

    const { location, modal_context }: Props = $props();

    let edit_mode = $state(false);
    const logged_character: PrivateCharacter | null = $derived(characterManager.getCharacter());

    const handleCancel = () => {
        modal_context.reject();
    };

    const toggleEditMode = () => {
        edit_mode = !edit_mode;
    };
</script>

<ModalHeader toggle={handleCancel}>{location.name}</ModalHeader>

<ModalBody class="location-info">
    {#if !edit_mode}
        <LocationInfoView {location} />
    {:else if edit_mode && logged_character !== null && logged_character.is_master}
        <LocationInfoEdit {location} onsaved={toggleEditMode} />
    {/if}
</ModalBody>

<ModalFooter>
    {#if logged_character !== null && logged_character.is_master}
        <Button color={edit_mode ? "danger" : "primary"} onclick={toggleEditMode}>
            {#if !edit_mode}
                Modifica
            {:else}
                Annulla Modifiche
            {/if}
        </Button>
    {/if}
    <Button color="secondary" onclick={handleCancel}>Chiudi</Button>
</ModalFooter>
