<script lang="ts">
    import { onMount, onDestroy } from "svelte";
    import { Button, ModalBody, ModalFooter, ModalHeader } from "@sveltestrap/sveltestrap";
    import type { ModalContext } from "$lib/types/view";

    interface Props {
        title?: string;
        message: string;
        confirm_text?: string;
        cancel_text?: string;
        timeout_seconds?: number;
        modal_context: ModalContext<boolean>;
    }

    const {
        title = "Conferma",
        message,
        confirm_text = "Conferma",
        cancel_text = "Annulla",
        timeout_seconds,
        modal_context
    }: Props = $props();

    // svelte-ignore state_referenced_locally
    let remaining_seconds = $state(timeout_seconds || 0);
    let timeout_id: ReturnType<typeof setTimeout> | null = null;
    let countdown_interval: ReturnType<typeof setInterval> | null = null;

    onMount(() => {
        if (timeout_seconds && timeout_seconds > 0) {
            remaining_seconds = timeout_seconds;

            // Countdown interval (update every second)
            countdown_interval = setInterval(() => {
                remaining_seconds--;
                if (remaining_seconds <= 0) {
                    if (countdown_interval) clearInterval(countdown_interval);
                }
            }, 1000);

            // Timeout timer (auto-reject after timeout_seconds)
            timeout_id = setTimeout(() => {
                if (countdown_interval) clearInterval(countdown_interval);
                handleCancel(); // Automatically cancel/reject
            }, timeout_seconds * 1000);
        }
    });

    onDestroy(() => {
        if (timeout_id) clearTimeout(timeout_id);
        if (countdown_interval) clearInterval(countdown_interval);
    });

    const handleConfirm = () => {
        if (timeout_id) clearTimeout(timeout_id);
        if (countdown_interval) clearInterval(countdown_interval);
        modal_context.resolve(true);
    };

    const handleCancel = () => {
        if (timeout_id) clearTimeout(timeout_id);
        if (countdown_interval) clearInterval(countdown_interval);
        modal_context.reject();
    };
</script>

<ModalHeader toggle={handleCancel}>
    {title}
</ModalHeader>

<ModalBody>
    <p>{@html message}</p>
    {#if timeout_seconds && timeout_seconds > 0}
        <p class="text-muted mt-3">
            <small>
                Chiusura automatica tra {remaining_seconds}
                {remaining_seconds === 1 ? "secondo" : "secondi"}...
            </small>
        </p>
    {/if}
</ModalBody>

<ModalFooter>
    <Button color="secondary" onclick={handleCancel}>
        {cancel_text}
    </Button>
    <Button color="primary" onclick={handleConfirm}>
        {confirm_text}
    </Button>
</ModalFooter>
