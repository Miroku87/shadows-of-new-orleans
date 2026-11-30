<script lang="ts">
    import { goto, invalidateAll } from "$app/navigation";
    import { appStateManager } from "$lib/managers/app_state_manager.svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { privateMessagingManager } from "$lib/managers/private_messaging_manager.svelte";
    import { Nav, NavItem, NavLink, Button, Icon, Badge } from "@sveltestrap/sveltestrap";
    import { ROLE_ADMIN, type PrivateCharacter } from "$lib/types/character";
    import { asset } from "$app/paths";
    import type { Asset } from "$app/types";
    import WeatherWidget from "$components/main_menu/weather_widget.svelte";

    interface MainMenuProps {
        app_version: string;
        onMenuItemClick?: (item: string) => void;
        onLogout?: () => void;
    }

    const { app_version, onLogout }: MainMenuProps = $props();

    /**
     * Handle menu collapse
     */
    const handleCollapse = () => {
        appStateManager.toggleMenu();
    };

    let character: PrivateCharacter | null = $derived(characterManager.getCharacter());

    let unread_count: number = $derived(
        privateMessagingManager.unread_counts.in_game +
            privateMessagingManager.unread_counts.off_game
    );

    let menu_items = $derived.by(() => {
        const items = [
            {
                id: "map",
                label: "Mappa",
                icon: "map",
                onclick: () => goto("/")
            },
            {
                id: "character",
                label: "Scheda PG",
                icon: "person-circle",
                onclick: () => modalsManager.openModal("character_sheet", "xl")
            },
            {
                id: "character-list",
                label: "Elenco Personaggi",
                icon: "book",
                onclick: () => modalsManager.openModal("characters_list", "xl")
            },
            {
                id: "messages",
                label: "Messaggi",
                icon: "chat-dots",
                onclick: () => modalsManager.openModal("private_messages", "xl")
            },
            {
                id: "board",
                label: "Bacheca",
                icon: "bag",
                onclick: () => modalsManager.openModal("board", "xl")
            },
            {
                id: "game-manual",
                label: "Manuale",
                icon: "journal-text",
                onclick: () => modalsManager.openModal("game_manual", "xl")
            },
            {
                id: "settings",
                label: "Impostazioni",
                icon: "gear",
                onclick: () => modalsManager.openModal("settings")
            }
        ];

        // Admin-only items
        if (character?.role === ROLE_ADMIN) {
            items.push({
                id: "admin-tools",
                label: "Strumenti Admin",
                icon: "tools",
                onclick: () => modalsManager.openModal("admin_tools", "lg")
            });
        }

        return items;
    });

    const handleLogout = async () => {
        try {
            await fetch("/api/auth/logout", {
                method: "POST",
                credentials: "include"
            });
            characterManager.clearCharacter();
            await invalidateAll();
            onLogout?.();
            appStateManager.is_authenticated = false;
            goto("/");
        } catch (e: unknown) {
            appStateManager.message = {
                type: "error",
                title: "Errore durante il logout",
                text: (e as Error).message
            };
        }
    };
</script>

<div class="h-100 shadow-sm">
    <div class="text-center px-3 py-2 border-bottom title position-relative">
        <h5 class="mb-0 menu-logo">
            <img src="/ui/logo/logo-ivory.svg" alt="Shadows of New Orleans" />
        </h5>
        <button class="collapse-btn" onclick={handleCollapse} aria-label="Chiudi menu">
            <Icon name="chevron-left" />
        </button>
    </div>
    <div class="text-center p-3 border-bottom title">
        <h3 class="mb-0">{character?.name}</h3>
        {#if character?.profile_thumbnail}
            <img
                class="thumbnail mt-2 rounded-circle"
                src={asset(character.profile_thumbnail as Asset)}
                alt="thumbnail" />
        {/if}
    </div>
    <WeatherWidget />
    <Nav vertical pills class="p-3 border-top">
        {#each menu_items as item}
            <NavItem class="mb-2">
                <NavLink
                    onclick={() => item.onclick()}
                    class="d-flex align-items-center justify-content-between gap-2 px-3 py-2">
                    <span class="d-flex align-items-center gap-2">
                        <Icon name={item.icon} />
                        {item.label}
                    </span>
                    {#if item.id === "messages" && unread_count > 0}
                        <Badge color="warning" pill class="ms-auto">
                            {unread_count > 99 ? "99+" : unread_count}
                        </Badge>
                    {/if}
                </NavLink>
            </NavItem>
        {/each}
    </Nav>

    <div class="p-3 border-top">
        <Button
            color="outline-danger"
            onclick={handleLogout}
            class="w-100 d-flex align-items-center justify-content-center gap-2">
            <Icon name="box-arrow-right" />
            Esci
        </Button>
    </div>
    <div class="version pb-1">v{app_version}</div>
</div>

<style>
    .shadow-sm {
        display: flex;
        flex-direction: column;
    }

    .title {
        color: var(--ink);
    }

    /* Narrower than the sidebar so the logo clears the collapse button on the right. */
    .menu-logo img {
        display: block;
        width: 140px;
        height: auto;
        margin: 0 auto;
    }

    .collapse-btn {
        position: absolute;
        right: 0.5rem;
        top: 50%;
        transform: translateY(-50%);
        background: transparent;
        border: none;
        color: var(--gold);
        cursor: pointer;
        padding: 0.25rem;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 0.25rem;
        transition: background-color 0.2s ease;
    }

    .collapse-btn:hover {
        background-color: var(--surface-raised);
    }

    .collapse-btn :global(svg) {
        width: 20px;
        height: 20px;
    }

    .thumbnail {
        width: 70%;
        aspect-ratio: 1/1;
        object-fit: cover;
    }

    :global(.main-menu .nav-link) {
        border-radius: 0.375rem;
        transition: all 0.2s ease;
    }

    .version {
        flex: 1;
        text-align: center;
        font-size: 0.7rem;
        color: var(--ink-muted);
        display: flex;
        flex-direction: column;
        justify-content: end;
    }

    :global(.main-menu .nav-link:hover) {
        background-color: var(--gold-tint);
        color: var(--gold-light);
    }
</style>
