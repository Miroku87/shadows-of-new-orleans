<script lang="ts">
    import { Button, Image, ModalBody, ModalFooter, ModalHeader } from "@sveltestrap/sveltestrap";
    import type { ModalContext } from "$lib/types/view";
    import { asset } from "$app/paths";
    import type { Asset } from "$app/types";

    interface Props {
        title: string;
        src: string;
        modal_context: ModalContext;
    }

    const { title, src, modal_context }: Props = $props();

    const handleCancel = () => {
        modal_context.reject();
    };
</script>

<ModalHeader toggle={handleCancel}>{title}</ModalHeader>

<ModalBody class="fullimage">
    <Image alt={title} src={asset(src as Asset)} />
</ModalBody>

<ModalFooter>
    <Button color="secondary" onclick={handleCancel}>Chiudi</Button>
</ModalFooter>

<style>
    :global(.fullimage) {
        text-align: center;
    }

    :global(.fullimage img) {
        max-width: 90%;
    }
</style>
