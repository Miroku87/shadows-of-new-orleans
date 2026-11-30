<script lang="ts">
    import { asset } from "$app/paths";
    import type { Asset } from "$app/types";
    import { Icon } from "@sveltestrap/sveltestrap";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import type { MinimalCharacter } from "$lib/types/character";
    import type { Location } from "$lib/types/locations";
    import Drawer from "$lib/utils/drawer";

    interface PresentCharacter {
        id: number;
        name: string;
        profile_thumbnail: string | null;
    }

    interface Props {
        location: Location;
        present_characters: PresentCharacter[];
        is_loading: boolean;
        oncharacterclick: (character: MinimalCharacter) => void;
        onrefresh: () => void;
        onloadall: () => void;
    }

    const {
        location,
        present_characters,
        is_loading,
        oncharacterclick,
        onrefresh,
        onloadall
    }: Props = $props();

    let sidebar_element = $state<HTMLElement>();

    let logged_character = $derived(characterManager.getCharacter());
    let is_admin = $derived(logged_character?.role === "admin");
    let location_image_url = $derived(
        location.image_url ? location.image_url : "/ui/icons/landscape-placeholder.svg"
    );

    /**
     * Handles character click
     */
    const handleCharacterClick = (character: PresentCharacter) => {
        const { profile_thumbnail, ...minimal_character } = character;
        oncharacterclick(minimal_character);
    };

    /**
     * Gets first letter of character name for avatar placeholder
     */
    const getAvatarInitial = (name: string): string => {
        return name.charAt(0).toUpperCase();
    };

    /**
     * Open modal with large image
     */
    const openLargeImage = () => {
        modalsManager.openModal("chat_room_location_info", "xl", {
            location: location
        });
    };

    /** Loads the entire location history if not already loading */
    const handleLoadAll = () => {
        if (is_loading) return;
        onloadall();
    };

    /** Opens the download chat modal */
    const handleDownloadChat = () => {
        if (!logged_character) return;

        modalsManager.openModal("download_chat", "lg", {
            location_id: location.id,
            location_name: location.name,
            character_id: logged_character.id
        });
    };

    /** Initializes the drawer when the mobile handle is attached */
    const mobileHandleReady = (handle: HTMLElement) => {
        if (handle.computedStyleMap().get("display")?.toString() === "none") {
            return;
        }

        if (!sidebar_element) return;

        const drawer = new Drawer({
            element: sidebar_element,
            handler: handle,
            direction: "left",
            hint: true,
            external_handler: true
        });

        return () => drawer.destroy();
    };
</script>

<div class="chat-room-sidebar" bind:this={sidebar_element}>
    <button class="mobile-handle" {@attach mobileHandleReady} aria-label="Informazioni location">
        <Icon name="info-circle" />
    </button>

    <div class="sidebar-header">
        <h5 class="mb-2">{location.name}</h5>
        <div class="text-muted small">
            <span class="character-count">{present_characters.length}</span>
            {present_characters.length === 1 ? "personaggio presente" : "personaggi presenti"}
        </div>
        <div class="location-image-container mt-2">
            <button class="location-image-btn" onclick={openLargeImage}>
                <img
                    class="location-image"
                    src={asset(location_image_url as Asset)}
                    alt={location.name} />
            </button>
        </div>
        <button
            class="btn btn-sm btn-outline-secondary refresh-btn mt-2 mb-2"
            onclick={onrefresh}
            title="Ricarica messaggi">
            <Icon name="arrow-clockwise" />
            <span class="refresh-text">Ricarica Chat</span>
        </button>
        {#if is_admin}
            <button
                class="btn btn-sm btn-outline-secondary load-all-btn mb-2"
                onclick={handleLoadAll}
                disabled={is_loading}
                title="Carica tutta la storia della chat">
                {#if is_loading}
                    <span class="spinner-border spinner-border-sm" role="status">
                        <span class="visually-hidden">Caricamento...</span>
                    </span>
                {:else}
                    <Icon name="clock-history" />
                {/if}
                <span class="load-all-text">Carica tutta la storia</span>
            </button>
        {/if}
        <button
            class="btn btn-sm btn-outline-secondary download-btn mb-2"
            onclick={handleDownloadChat}
            title="Scarica chat">
            <Icon name="download" />
            <span class="download-text">Scarica Chat</span>
        </button>
    </div>

    <div class="characters-list">
        {#if present_characters.length === 0}
            <div class="empty-state">
                <p class="text-muted small">Nessun personaggio presente in questa location.</p>
            </div>
        {:else}
            {#each present_characters as character (character.id)}
                <div
                    class="character-item"
                    class:current-character={character.id === logged_character?.id}
                    role="button"
                    tabindex="0"
                    onclick={() => handleCharacterClick(character)}
                    onkeydown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleCharacterClick(character);
                        }
                    }}>
                    <div class="d-flex align-items-center gap-2">
                        <div class="position-relative">
                            {#if character.profile_thumbnail}
                                <img
                                    src={character.profile_thumbnail}
                                    alt={character.name}
                                    class="character-avatar-small" />
                            {:else}
                                <div class="character-avatar-placeholder-small">
                                    {getAvatarInitial(character.name)}
                                </div>
                            {/if}
                            <span class="online-indicator"></span>
                        </div>
                        <div class="character-name">{character.name}</div>
                    </div>
                </div>
            {/each}
        {/if}
    </div>
</div>

<style>
    .refresh-btn {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
    }


    .download-btn {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
    }


    .load-all-btn {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
    }


    .mobile-handle {
        display: none;
    }

    @media (max-width: 768px) {
        .chat-room-sidebar {
            position: fixed;
            top: 0;
            right: 0;
            width: 80dvw;
            height: 100dvh;
            z-index: 999;
            background-color: var(--surface);
            border-left: var(--stroke-hairline) solid var(--line);
            box-shadow: var(--shadow-panel);
        }

        .mobile-handle {
            display: flex;
            align-items: center;
            justify-content: center;
            position: absolute;
            bottom: 3rem;
            left: 0;
            transform: translateX(-100%);
            background-color: var(--gold);
            color: var(--on-gold);
            border: none;
            border-radius: 0.375rem 0 0 0.375rem;
            padding: 0.75rem;
            cursor: pointer;
            box-shadow: var(--shadow-panel);
        }

        .mobile-handle :global(svg) {
            width: 20px;
            height: 20px;
        }
    }
</style>
