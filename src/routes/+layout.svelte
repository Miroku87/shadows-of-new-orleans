<script lang="ts">
    import "$styles/tokens.css";
    import "$styles/ornaments.css";
    import "$styles/bootstrap_theme.css";
    import { onMount, onDestroy, type Snippet } from "svelte";
    import {
        Button,
        Icon,
        Modal,
        ModalBody,
        ModalFooter,
        ModalHeader,
        Container,
        Row,
        Col,
        useColorMode
    } from "@sveltestrap/sveltestrap";
    import { goto, replaceState } from "$app/navigation";
    import type { User } from "lucia";
    import type { Session } from "lucia";
    import LoginCard from "$components/auth/login_card.svelte";
    import MainMenu from "$components/main_menu/main_menu.svelte";
    import MenuToggleButton from "$components/main_menu/menu_toggle_button.svelte";
    import ToastContainer from "$components/toasts/toast_container.svelte";
    import { appStateManager } from "$lib/managers/app_state_manager.svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import type { PrivateCharacter } from "$lib/types/character";
    import type { Settings } from "$lib/types/settings";
    import type { WeatherRecord } from "$lib/types/weather";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { settingsManager } from "$lib/managers/settings_manager.svelte";
    import { weatherManager } from "$lib/managers/weather_manager.svelte";
    import { notificationManager } from "$lib/managers/notification_manager.svelte";
    import { privateMessagingManager } from "$lib/managers/private_messaging_manager.svelte";
    import { systemSSEManager } from "$lib/managers/system_sse_manager.svelte";
    import { heartbeatManager } from "$lib/managers/heartbeat_manager.svelte";
    import { requestPermissionAtLogin } from "$lib/utils/notifications";
    import Loading from "$components/ui/loading.svelte";
    import { FONT_SIZE_MAP } from "$config";
    import { page } from "$app/state";
    import { EMAIL_VERIFICATION_ROUTE, DEBUG_ROUTE } from "$config/routes";
    import {
        parseRedirectIntent,
        executeRedirectIntent,
        cleanRedirectParams
    } from "$lib/utils/redirect";

    interface LayoutData {
        app_version: string;
        current_character: PrivateCharacter;
        settings: Settings;
        weather: WeatherRecord | null;
        session: Session | null;
        user: User | null;
    }

    interface Props {
        data?: LayoutData;
        children: Snippet<[]>;
    }

    const { data, children }: Props = $props();

    let is_email_verification_page = $derived(
        page.route.id === EMAIL_VERIFICATION_ROUTE && page.url.searchParams.get("token") != null
    );

    let is_debug_page = $derived(page.route.id === DEBUG_ROUTE);

    const handleError = (event: Event) => {
        // Capture phase also receives resource load errors (img, script, link): components handle those locally
        if (event.target instanceof Element) return;

        console.log("Error:", event);

        let error_message: string;

        if (event instanceof CustomEvent && event.detail) {
            error_message = event.detail.message || event.detail;
        } else if (event instanceof ErrorEvent) {
            error_message = event.message;
        } else if (event instanceof Event && "message" in event) {
            error_message = (event as any).message;
        } else {
            error_message = "Si è verificato un errore sconosciuto";
        }

        appStateManager.message = { text: error_message, type: "error" };
    };

    const handleLogout = () => {
        goto("/");
    };

    const closeMessageModal = () => {
        appStateManager.message = null;
    };

    const onLoginSuccess = () => {
        appStateManager.is_authenticated = true;
    };

    $effect(() => {
        if (data?.current_character) {
            characterManager.setCharacter(data.current_character);
        }
    });

    $effect(() => {
        if (data?.settings) {
            settingsManager.setSettings(data.settings);
        }
    });

    $effect(() => {
        if (data?.weather) {
            weatherManager.setWeather(data.weather);
            weatherManager.startAutoRefresh();
        }
    });

    // Apply font size from settings
    $effect(() => {
        const settings = settingsManager.getSettings();
        if (settings.font_size && typeof document !== "undefined") {
            const size = FONT_SIZE_MAP[settings.font_size];
            document.documentElement.style.setProperty("--bs-body-font-size", size);
        }
    });

    // Request notification permissions at login if enabled
    let has_requested_notification_permission = false;
    $effect(() => {
        if (!appStateManager.is_authenticated) return;
        if (!settingsManager.getSettings().chat_notifications_enabled) return;
        if (notificationManager.permission !== "default") return;
        if (has_requested_notification_permission) return;

        has_requested_notification_permission = true;
        requestPermissionAtLogin();
    });

    $effect(() => {
        if (data && data.session) {
            appStateManager.is_authenticated = true;
            appStateManager.is_loading = false;
        } else if (data && !data.session) {
            appStateManager.is_authenticated = false;
            appStateManager.is_loading = false;
        }
    });

    // Initialize SSE connections when authenticated
    let has_initialized_sse = false;
    $effect(() => {
        if (!appStateManager.is_authenticated) {
            // Disconnect SSE when logging out
            if (has_initialized_sse) {
                privateMessagingManager.disconnectSSE();
                privateMessagingManager.reset();
                systemSSEManager.disconnectSSE();
            }
            has_initialized_sse = false;
            return;
        }
        if (has_initialized_sse) return;

        has_initialized_sse = true;

        // Connect SSE for real-time updates
        privateMessagingManager.connectSSE();
        systemSSEManager.connectSSE();

        // Load initial unread counts
        privateMessagingManager.updateUnreadCounts();
    });

    // Initialize heartbeat when authenticated
    let has_initialized_heartbeat = false;
    $effect(() => {
        if (!appStateManager.is_authenticated) {
            if (has_initialized_heartbeat) {
                heartbeatManager.stop();
            }
            has_initialized_heartbeat = false;
            return;
        }
        if (has_initialized_heartbeat) return;

        has_initialized_heartbeat = true;
        heartbeatManager.start();
    });

    // Capture redirect intent immediately from initial URL, before any navigation can clear params
    let saved_redirect_intent = parseRedirectIntent(page.url.searchParams);
    let has_handled_redirect = false;

    /** Execute saved redirect intent, clean URL params, and open modal */
    const handleRedirect = () => {
        if (has_handled_redirect) return;
        has_handled_redirect = true;

        if (!saved_redirect_intent) return;

        // Defer replaceState to next macrotask so the SvelteKit router is fully initialized
        setTimeout(() => {
            const clean_path = cleanRedirectParams(page.url);
            replaceState(clean_path, {});
        });

        executeRedirectIntent(saved_redirect_intent);
        saved_redirect_intent = null;
    };

    // Post-login redirect: when is_authenticated flips to true, execute saved intent
    $effect(() => {
        if (!appStateManager.is_authenticated) {
            has_handled_redirect = false;
            return;
        }

        handleRedirect();
    });

    onMount(() => {
        useColorMode("dark");
    });

    onDestroy(() => {
        privateMessagingManager.disconnectSSE();
        systemSSEManager.disconnectSSE();
        weatherManager.stopAutoRefresh();
        heartbeatManager.stop();
    });
</script>

<svelte:window onerrorcapture={handleError} />

<svelte:head>
    <link
        rel="stylesheet"
        href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" />
    <link
        rel="stylesheet"
        href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.2/font/bootstrap-icons.css" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
    <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Kurale&family=Cormorant+Upright:wght@400;500;600;700&display=swap" />
</svelte:head>

<div class="min-vh-100">
    {#if appStateManager.is_loading}
        <Loading />
    {:else if is_email_verification_page || is_debug_page}
        {@render children()}
    {:else if appStateManager.is_authenticated}
        <!-- Layout per utenti autenticati -->
        <div class="app-layout">
            <!-- Backdrop for mobile -->
            {#if !appStateManager.menu_collapsed && appStateManager.is_mobile}
                <button
                    class="menu-backdrop"
                    onclick={() => appStateManager.toggleMenu()}
                    onkeydown={(e) => e.key === "Escape" && appStateManager.toggleMenu()}
                    aria-label="Chiudi menu">
                </button>
            {/if}

            <!-- Menu Toggle Button -->
            <MenuToggleButton />

            <!-- Menu laterale -->
            <div
                class="menu-sidebar"
                class:collapsed={appStateManager.menu_collapsed}
                class:mobile={appStateManager.is_mobile}>
                <MainMenu onLogout={handleLogout} app_version={data?.app_version ?? "0.0.0"} />
            </div>

            <!-- Contenuto principale -->
            <div
                class="main-content"
                class:menu-collapsed={appStateManager.menu_collapsed}
                class:mobile={appStateManager.is_mobile}>
                {@render children()}
            </div>
        </div>
    {:else}
        <!-- Layout per utenti non autenticati -->
        <Container>
            <Row class="justify-content-center">
                <h1 class="login-logo mt-5 mb-2">
                    <img src="/ui/logo/logo-ivory.svg" alt="Shadows of New Orleans" />
                </h1>

                <Col sm="12" md="8" lg="5">
                    <LoginCard {onLoginSuccess} />
                </Col>
            </Row>
        </Container>
    {/if}
</div>

{#if appStateManager.message}
    <Modal
        class="{appStateManager.message.type}-modal"
        isOpen={true}
        toggle={closeMessageModal}
        size="sm">
        {#if appStateManager.message.title}
            <ModalHeader toggle={closeMessageModal}>
                {#if appStateManager.message.type === "error"}
                    <Icon name="exclamation-triangle-fill" class="text-danger me-2" />
                {/if}
                {appStateManager.message.title}
            </ModalHeader>
        {/if}
        <ModalBody>
            {appStateManager.message.text}
        </ModalBody>
        <ModalFooter>
            <Button onclick={closeMessageModal}>Chiudi</Button>
        </ModalFooter>
    </Modal>
{/if}

{#each modalsManager.getOpenModals() as info (info.modal)}
    <Modal isOpen={true} toggle={() => modalsManager.closeModal(info.modal)} size={info.size}>
        {#if info.has_custom_body === true}
            <info.component {...info.props}></info.component>
        {:else}
            <ModalHeader toggle={() => modalsManager.closeModal(info.modal)} />
            <ModalBody>
                <info.component {...info.props}></info.component>
            </ModalBody>
            <ModalFooter>
                <Button onclick={() => modalsManager.closeModal(info.modal)}>Chiudi</Button>
            </ModalFooter>
        {/if}
    </Modal>
{/each}

<!-- Toast notifications (global) -->
<ToastContainer />

<style>
    .login-logo {
        display: flex;
        justify-content: center;
    }

    .login-logo img {
        width: min(360px, 100%);
        height: auto;
    }

    /* :global(html) {
        font-size: 62.5%;
    } */

    /* App Layout */
    .app-layout {
        display: flex;
        min-height: 100dvh;
        position: relative;
        overflow: hidden;
    }

    /* Menu Sidebar */
    .menu-sidebar {
        width: 250px;
        height: 100dvh;
        z-index: 1030;
        background-color: var(--surface);
        border-right: var(--stroke-hairline) solid var(--line);
        overflow: hidden;
        overflow-y: auto;
        transition: transform 0.3s ease;
    }

    /* Desktop: absolute positioning */
    @media (min-width: 768px) {
        .menu-sidebar {
            position: absolute;
            top: 0;
            left: 0;
        }

        .menu-sidebar.collapsed {
            transform: translateX(-250px);
        }
    }

    /* Mobile: fixed positioning and overlay */
    @media (max-width: 767.98px) {
        .menu-sidebar.mobile {
            position: fixed;
            top: 0;
            left: 0;
            transform: translateX(-250px);
            box-shadow: var(--shadow-panel);
        }

        .menu-sidebar.mobile:not(.collapsed) {
            transform: translateX(0);
        }
    }

    /* Main Content */
    .main-content {
        flex: 1;
        min-height: 100dvh;
        transition: margin-left 0.3s ease;
        overflow-x: hidden;
    }

    /* Desktop: adjust margin when menu is visible */
    @media (min-width: 768px) {
        .main-content:not(.mobile):not(.menu-collapsed) {
            margin-left: 250px;
        }

        .main-content:not(.mobile).menu-collapsed {
            margin-left: 0;
        }
    }

    /* Mobile: no margin adjustment */
    @media (max-width: 767.98px) {
        .main-content.mobile {
            margin-left: 0;
            width: 100%;
        }
    }

    /* Backdrop for mobile */
    .menu-backdrop {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background-color: var(--scrim);
        z-index: 1020;
        cursor: pointer;
        animation: fadeIn 0.3s ease;
        border: none;
        padding: 0;
    }

    @keyframes fadeIn {
        from {
            opacity: 0;
        }
        to {
            opacity: 1;
        }
    }

    :global([data-bs-theme="dark"] .error-modal .modal-content) {
        --modal-plate: var(--blood-text);
        --modal-line: var(--blood);
    }

    :global(.min-h-100) {
        min-height: 100%;
    }

    /*
     * Workaround: sveltestrap transitions break with prefers-reduced-motion.
     * Bootstrap sets transition:none, sveltestrap reads duration=0, and in
     * Svelte 5 the tick callback never fires so the "show" class is never added.
     * We restore a minimal transition so getTransitionDuration() returns > 0.
     * See: https://github.com/sveltestrap/sveltestrap/issues/128
     */
    @media (prefers-reduced-motion: reduce) {
        :global(.modal.fade),
        :global(.modal-backdrop.fade),
        :global(.collapsing) {
            transition-duration: 1ms !important;
        }
    }

    /* Force cursor not-allowed on all disabled buttons */
    :global(button:disabled),
    :global(button[disabled]),
    :global(.btn:disabled),
    :global(.btn.disabled),
    :global(.dropdown-toggle:disabled),
    :global(.dropdown-toggle.disabled) {
        cursor: not-allowed !important;
        pointer-events: auto !important;
    }

    /*
     * Prevent iOS/iPadOS auto-zoom on focus: Safari and Chrome on touch devices
     * zoom into any focused input whose font-size is below 16px and often leave
     * the page zoomed in afterwards. Forcing a minimum 16px font on form fields
     * for coarse pointers stops the auto-zoom while keeping manual zoom available.
     */
    @media (pointer: coarse) {
        :global(input),
        :global(textarea),
        :global(select),
        :global(.form-control),
        :global(.form-select) {
            font-size: 16px;
        }
    }
</style>
