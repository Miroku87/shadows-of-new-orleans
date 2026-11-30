<script lang="ts">
    import { Nav, NavItem, NavLink } from "@sveltestrap/sveltestrap";
    import MessageFormActionTab from "./message_form_action_tab.svelte";
    import MessageFormDiceTab from "./message_form_dice_tab.svelte";
    import SpectatorOverlay from "./spectator_overlay.svelte";
    import { chatSSEManager } from "./chat_sse_manager.svelte";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import type { SendMessageFormData } from "$lib/types/chat";
    import type { MinimalCharacter } from "$lib/types/character";
    import type { AbilitiesByType } from "$lib/types/ability";
    import type { Location } from "$lib/types/locations";
    import { appStateManager } from "$lib/managers/app_state_manager.svelte";
    import Drawer from "$lib/utils/drawer";

    interface Props {
        location: Location;
        characters_in_location: MinimalCharacter[];
        all_characters: MinimalCharacter[];
        all_abilities: AbilitiesByType;
        max_message_length: number;
        whisper_recipients?: MinimalCharacter[];
        other_location_name?: string | null;
    }

    let {
        location,
        characters_in_location,
        all_characters,
        all_abilities,
        max_message_length,
        whisper_recipients = $bindable([]),
        other_location_name
    }: Props = $props();

    // Get current character from manager
    const character = characterManager.getCharacter();
    const is_master_or_admin = character && (character.is_master || character.is_admin);

    // Derive spectator status reactively
    const is_spectator = $derived(chatSSEManager.isSpectator());

    // Check if character is already in the present characters list (already an active participant)
    const is_already_participant = $derived.by(() => {
        if (!character) return false;
        return characters_in_location.some((c) => c.id === character.id);
    });

    // Tab state
    let active_tab = $state<"action" | "dice">("action");

    // Element refs
    let form_element = $state<HTMLElement>();

    // Form state for action tab
    let message = $state("");
    let character_tag = $state("");
    let message_tag = $state("");

    /**
     * Handles tab change
     */
    const handleTabChange = (tab: "action" | "dice") => {
        active_tab = tab;
    };

    /**
     * Handles message submission - sends message directly to API
     */
    const handleMessageSubmit = async (form_data: SendMessageFormData) => {
        try {
            const response = await fetch(`/api/chat/${location.id}/messages`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(form_data)
            });

            if (!response.ok) {
                const error_data = await response.json();
                console.error("Error sending message:", JSON.stringify(error_data, null, 5));
                throw new Error(error_data.message || "Failed to send message");
            }

            // Clear form state on success (only for action tab)
            if (active_tab === "action") {
                message = "";
            }
        } catch (error) {
            console.error("Error sending message:", JSON.stringify(error, null, 5));

            appStateManager.message = {
                text: (error as Error).message || "Errore durante l'invio del messaggio",
                type: "error",
                title: "Errore"
            };
            throw error;
        }
    };

    /** Initializes the drawer when the mobile handle is attached */
    const mobileHandleReady = (handle: HTMLElement) => {
        if (handle.computedStyleMap().get("display")?.toString() === "none") {
            return; // Don't initialize drawer if handle is not visible (i.e., on desktop)
        }

        if (!form_element) return;

        const drawer = new Drawer({
            element: form_element,
            handler: handle,
            direction: "up",
            hint: true
        });

        return () => drawer.destroy();
    };
</script>

<div
    class="message-form"
    class:spectator-mode={is_spectator && is_master_or_admin}
    bind:this={form_element}>
    <!-- Spectator Overlay (only for master/admin who are spectators and not already participants) -->
    {#if is_spectator && is_master_or_admin && !is_already_participant && character}
        <SpectatorOverlay {character} location_id={location.id} {other_location_name} />
    {/if}

    <div class="mobile-handle" {@attach mobileHandleReady}></div>

    <!-- Tab Navigation -->
    <Nav tabs class="px-3">
        <NavItem>
            <NavLink active={active_tab === "action"} onclick={() => handleTabChange("action")}>
                Azione
            </NavLink>
        </NavItem>
        <NavItem>
            <NavLink active={active_tab === "dice"} onclick={() => handleTabChange("dice")}>
                Tiro di Dadi
            </NavLink>
        </NavItem>
    </Nav>

    <!-- Tab Content -->
    <div
        class="tab-content h-100"
        class:action={active_tab === "action"}
        class:dice={active_tab === "dice"}>
        <div class="tab-panel" class:hidden={active_tab !== "action"}>
            <MessageFormActionTab
                {location}
                {message}
                {max_message_length}
                {characters_in_location}
                {all_characters}
                {all_abilities}
                bind:character_tag
                bind:message_tag
                bind:whisper_recipients
                onmessagesubmit={handleMessageSubmit} />
        </div>
        <div class="tab-panel" class:hidden={active_tab !== "dice"}>
            <MessageFormDiceTab
                {characters_in_location}
                onmessagesubmit={handleMessageSubmit} />
        </div>
    </div>
</div>

<style>
    .message-form {
        height: 100%;
        display: flex;
        flex-direction: column;
        overflow: visible;
        position: relative;
        background-color: var(--bs-body-bg);
    }

    .mobile-handle {
        display: none;
    }

    .tab-content {
        flex: 1;
        overflow-y: auto;
        overflow-x: visible;
    }

    .tab-panel {
        height: 100%;
    }

    .tab-panel.hidden {
        display: none;
    }

    @media (max-width: 768px) {
        .message-form {
            border-top-left-radius: 1rem;
            border-top-right-radius: 1rem;
            position: fixed;
            top: 5dvh;
            left: 0;
            right: 0;
            height: 95dvh;
            z-index: 1000;
            box-shadow: var(--shadow-panel);
        }

        .tab-content:not(.dice) {
            display: flex;
            flex-direction: column;
            overflow: hidden;
        }

        .mobile-handle {
            display: block;
            width: 40px;
            height: 5px;
            background-color: var(--line-strong);
            border-radius: 2.5px;
            margin: 1rem auto;
        }
    }
</style>
