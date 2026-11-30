<script lang="ts">
    import { Button, ModalBody, ModalFooter, ModalHeader } from "@sveltestrap/sveltestrap";
    import type { ModalContext } from "$lib/types/view";
    import type { Item } from "$lib/types/character";

    interface Props {
        items: Item[];
        modal_context: ModalContext<Item[]>;
    }

    const { items, modal_context }: Props = $props();
    let selected_items: Item[] = $state([]);

    const handleConfirm = () => {
        modal_context.resolve(selected_items);
    };

    const handleCancel = () => {
        modal_context.reject();
    };
</script>

<ModalHeader toggle={handleCancel}>Seleziona Oggetti</ModalHeader>

<ModalBody>
    <p>Seleziona gli oggetti che vuoi usare</p>
</ModalBody>

<ModalFooter>
    <Button color="secondary" onclick={handleCancel}>Annulla</Button>
    <Button color="primary" onclick={handleConfirm}>Conferma</Button>
</ModalFooter>
