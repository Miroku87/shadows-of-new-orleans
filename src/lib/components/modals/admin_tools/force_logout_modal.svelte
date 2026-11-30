<script lang="ts">
    import {
        Button,
        Icon,
        ModalBody,
        ModalFooter,
        ModalHeader,
        Spinner
    } from "@sveltestrap/sveltestrap";
    import type { ModalContext } from "$lib/types/view";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import { toastsManager } from "$lib/managers/toasts_manager.svelte";

    interface Props {
        modal_context: ModalContext<void>;
    }

    const { modal_context }: Props = $props();

    let is_loading = $state(false);

    /**
     * Handles force logout of all users with confirmation
     */
    const handleForceLogout = async () => {
        try {
            await modalsManager.openModal<boolean>("confirmation", "sm", {
                title: "Conferma Disconnessione",
                message:
                    "Sei sicuro di voler disconnettere tutti gli utenti? Tutti verranno disconnessi e la pagina si ricarichera' automaticamente per tutti gli utenti. La tua sessione verra' preservata.",
                confirm_text: "Disconnetti Tutti",
                cancel_text: "Annulla"
            });
        } catch {
            return;
        }

        is_loading = true;
        try {
            const response = await fetch("/api/admin/force-logout", {
                method: "POST",
                credentials: "include"
            });

            if (response.ok) {
                toastsManager.showToast("Tutti gli utenti sono stati disconnessi.", "success");
            } else {
                toastsManager.showToast("Errore durante la disconnessione forzata.", "error");
            }
        } catch (err) {
            console.error("[AdminTools] Force logout error:", err);
            toastsManager.showToast("Errore durante la disconnessione forzata.", "error");
        } finally {
            is_loading = false;
        }
    };
</script>

<ModalHeader toggle={() => modal_context.reject()}>Disconnessione Forzata</ModalHeader>
<ModalBody>
    <p class="text-muted small">
        Disconnetti forzatamente tutti gli utenti connessi. Le sessioni verranno invalidate e
        l'applicazione si ricarichera' automaticamente per tutti gli utenti. La tua sessione verra'
        preservata.
    </p>
    <Button
        color="danger"
        onclick={handleForceLogout}
        disabled={is_loading}
        class="d-flex align-items-center gap-2">
        {#if is_loading}
            <Spinner size="sm" />
        {:else}
            <Icon name="box-arrow-right" />
        {/if}
        Disconnetti Tutti
    </Button>
</ModalBody>
<ModalFooter>
    <Button color="secondary" onclick={() => modal_context.reject()}>Chiudi</Button>
</ModalFooter>
