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

    interface Props {
        modal_context: ModalContext<void>;
    }

    const { modal_context }: Props = $props();

    let manual_refresh_loading = $state(false);
    let manual_refresh_message = $state("");

    const tools = [
        {
            id: "abilities_manager",
            label: "Gestione Abilità",
            icon: "stars",
            description: "Crea, modifica e gestisci le abilità",
            color: "primary",
            modal: "abilities_manager" as const,
            size: "xl" as const
        },
        {
            id: "force_logout",
            label: "Disconnessione Forzata",
            icon: "power",
            description: "Disconnetti tutti gli utenti connessi",
            color: "danger",
            modal: "admin_force_logout" as const,
            size: "md" as const
        },
        {
            id: "login_lock",
            label: "Blocco Login",
            icon: "lock",
            description: "Blocca o sblocca l'accesso al sito",
            color: "warning",
            modal: "admin_login_lock" as const,
            size: "lg" as const
        },
        {
            id: "wild_magic",
            label: "Magia Selvaggia",
            icon: "lightning",
            description: "Gestisci gli effetti del D100 della magia selvaggia",
            color: "info",
            modal: "admin_wild_magic" as const,
            size: "xl" as const
        }
    ];

    /**
     * Opens the corresponding sub-modal for the selected tool
     */
    const openTool = (
        modal: (typeof tools)[number]["modal"],
        size: (typeof tools)[number]["size"]
    ) => {
        modalsManager.openModal(modal, size);
    };

    /** Invalidate the game manual cache and re-fetch from Google Docs */
    const refreshManualCache = async () => {
        manual_refresh_loading = true;
        manual_refresh_message = "";
        try {
            const response = await fetch("/api/manual/refresh", { method: "POST" });
            if (!response.ok) throw new Error(`Errore ${response.status}`);
            const result = await response.json();
            manual_refresh_message = `Aggiornato alle ${new Date(result.fetched_at).toLocaleTimeString("it-IT")}`;
        } catch {
            manual_refresh_message = "Errore durante il refresh";
        } finally {
            manual_refresh_loading = false;
        }
    };
</script>

<ModalHeader toggle={() => modal_context.reject()}>Strumenti Admin</ModalHeader>
<ModalBody>
    <div class="tools-grid">
        {#each tools as tool}
            <button class="tool-card" onclick={() => openTool(tool.modal, tool.size)}>
                <span class="tool-icon text-{tool.color}">
                    <Icon name={tool.icon} />
                </span>
                <span class="tool-label">{tool.label}</span>
                <span class="tool-description text-muted">{tool.description}</span>
            </button>
        {/each}

        <button class="tool-card" onclick={refreshManualCache} disabled={manual_refresh_loading}>
            <span class="tool-icon text-secondary">
                {#if manual_refresh_loading}
                    <Spinner size="sm" />
                {:else}
                    <Icon name="arrow-clockwise" />
                {/if}
            </span>
            <span class="tool-label">Ricarica il Manuale</span>
            <span class="tool-description text-muted">
                {manual_refresh_message || "Invalida la cache del manuale di gioco"}
            </span>
        </button>
    </div>
</ModalBody>
<ModalFooter>
    <Button color="secondary" onclick={() => modal_context.reject()}>Chiudi</Button>
</ModalFooter>

<style>
    .tools-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
        gap: 1rem;
    }

    .tool-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.5rem;
        padding: 1.5rem 1rem;
        border: 1px solid var(--bs-border-color);
        border-radius: 0.5rem;
        background: var(--bs-body-bg);
        cursor: pointer;
        transition:
            border-color 0.2s ease,
            box-shadow 0.2s ease;
        text-align: center;
    }

    .tool-card:hover {
        border-color: var(--gold);
        box-shadow: var(--shadow-glow);
    }

    .tool-icon {
        font-size: 1.75rem;
    }

    .tool-icon :global(svg) {
        width: 1.75rem;
        height: 1.75rem;
    }

    .tool-label {
        font-weight: 600;
        font-size: 0.95rem;
    }

    .tool-description {
        font-size: 0.8rem;
        line-height: 1.3;
    }
</style>
