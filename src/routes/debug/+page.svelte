<script lang="ts">
    import { onMount } from "svelte";
    import { appStateManager } from "$lib/managers/app_state_manager.svelte";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { systemSSEManager } from "$lib/managers/system_sse_manager.svelte";
    import { privateMessagingManager } from "$lib/managers/private_messaging_manager.svelte";
    import { notificationManager } from "$lib/managers/notification_manager.svelte";
    import { settingsManager } from "$lib/managers/settings_manager.svelte";
    import { page } from "$app/state";

    interface DebugEntry {
        label: string;
        value: string;
        warn?: boolean;
    }

    interface DebugSection {
        id: string;
        title: string;
        entries: DebugEntry[];
    }

    let bootstrap_css_loaded = $state(false);
    let bootstrap_icons_loaded = $state(false);
    let prefers_reduced_motion = $state(false);
    let prefers_color_scheme = $state("unknown");
    let viewport_width = $state(0);
    let viewport_height = $state(0);
    let touch_support = $state(false);
    let cookies_enabled = $state(false);
    let is_online = $state(true);
    let all_section_ids = ["browser", "app", "settings", "sse", "resources"];
    let open_sections = $state(new Set<string>(all_section_ids));

    /** Check if a stylesheet from a given CDN origin is loaded */
    const isStylesheetLoaded = (href_fragment: string): boolean => {
        for (const sheet of document.styleSheets) {
            try {
                if (sheet.href?.includes(href_fragment) && sheet.cssRules.length > 0) {
                    return true;
                }
            } catch {
                // CORS may block cssRules access - if we got a sheet object it likely loaded
                if (sheet.href?.includes(href_fragment)) return true;
            }
        }
        return false;
    };

    const collectInfo = () => {
        bootstrap_css_loaded = isStylesheetLoaded("bootstrap@5");
        bootstrap_icons_loaded = isStylesheetLoaded("bootstrap-icons@");
        prefers_reduced_motion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        prefers_color_scheme = window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light";
        viewport_width = window.innerWidth;
        viewport_height = window.innerHeight;
        touch_support = "ontouchstart" in window || navigator.maxTouchPoints > 0;
        cookies_enabled = navigator.cookieEnabled;
        is_online = navigator.onLine;
    };

    const toggleSection = (id: string) => {
        const next = new Set(open_sections);
        if (next.has(id)) {
            next.delete(id);
        } else {
            next.add(id);
        }
        open_sections = next;
    };

    const openAll = () => {
        open_sections = new Set(sections.map((s) => s.id));
    };

    const closeAll = () => {
        open_sections = new Set();
    };

    onMount(() => {
        collectInfo();
    });

    let app_version = $derived(page.data?.app_version ?? "unknown");
    let character = $derived(characterManager.getCharacter());
    let settings = $derived(settingsManager.getSettings());

    let sections: DebugSection[] = $derived.by(() => {
        const result: DebugSection[] = [];

        // Browser / System
        result.push({
            id: "browser",
            title: "Browser / Sistema",
            entries: [
                { label: "User-Agent", value: typeof navigator !== "undefined" ? navigator.userAgent : "N/A" },
                { label: "Viewport", value: `${viewport_width} x ${viewport_height}` },
                {
                    label: "prefers-reduced-motion",
                    value: prefers_reduced_motion ? "reduce" : "no-preference",
                    warn: prefers_reduced_motion
                },
                { label: "prefers-color-scheme", value: prefers_color_scheme },
                { label: "Touch support", value: touch_support ? "yes" : "no" },
                { label: "Cookies enabled", value: cookies_enabled ? "yes" : "no", warn: !cookies_enabled },
                { label: "Online", value: is_online ? "yes" : "no", warn: !is_online }
            ]
        });

        // App
        result.push({
            id: "app",
            title: "App",
            entries: [
                { label: "Versione app", value: app_version },
                { label: "Autenticato", value: appStateManager.is_authenticated ? "yes" : "no" },
                {
                    label: "Character attivo",
                    value: character ? `${character.name} (id: ${character.id})` : "nessuno"
                },
                {
                    label: "Notifiche browser",
                    value: notificationManager.permission,
                    warn: notificationManager.permission === "denied"
                }
            ]
        });

        // Settings
        result.push({
            id: "settings",
            title: "Impostazioni utente",
            entries: [
                { label: "Notifiche chat", value: settings.chat_notifications_enabled ? "enabled" : "disabled" },
                { label: "Notifiche messaggi", value: settings.messaging_notifications_enabled ? "enabled" : "disabled" },
                { label: "Notifiche bacheca", value: settings.board_notifications_enabled ? "enabled" : "disabled" },
                { label: "Font size", value: settings.font_size ?? "default" },
                { label: "Chat layout", value: settings.chat_layout ?? "default" }
            ]
        });

        // SSE Connections
        result.push({
            id: "sse",
            title: "SSE Connections",
            entries: [
                {
                    label: "System SSE",
                    value: systemSSEManager.is_connected ? "connected" : "disconnected",
                    warn: appStateManager.is_authenticated && !systemSSEManager.is_connected
                },
                {
                    label: "Private Messaging SSE",
                    value: privateMessagingManager.sse_connected ? "connected" : "disconnected",
                    warn: appStateManager.is_authenticated && !privateMessagingManager.sse_connected
                }
            ]
        });

        // Resources
        result.push({
            id: "resources",
            title: "Risorse CDN",
            entries: [
                {
                    label: "Bootstrap CSS",
                    value: bootstrap_css_loaded ? "loaded" : "NOT loaded",
                    warn: !bootstrap_css_loaded
                },
                {
                    label: "Bootstrap Icons",
                    value: bootstrap_icons_loaded ? "loaded" : "NOT loaded",
                    warn: !bootstrap_icons_loaded
                }
            ]
        });

        return result;
    });
</script>

<svelte:head>
    <title>Debug - Shadows of New Orleans</title>
</svelte:head>

<div class="debug-page">
    <h2>Debug Info</h2>
    <p class="subtitle">
        Fai uno screenshot di questa pagina e invialo per segnalare un problema.
    </p>

    <div class="actions">
        <button onclick={openAll}>Apri tutto</button>
        <button onclick={closeAll}>Chiudi tutto</button>
    </div>

    {#each sections as section (section.id)}
        {@const is_open = open_sections.has(section.id)}
        <div class="accordion-item">
            <button
                class="accordion-header"
                onclick={() => toggleSection(section.id)}
                aria-expanded={is_open}>
                <span>{section.title}</span>
                <span class="chevron" class:open={is_open}>&#9650;</span>
            </button>
            {#if is_open}
                <div class="accordion-body">
                    <table>
                        <tbody>
                            {#each section.entries as entry}
                                <tr>
                                    <td class="entry-label">{entry.label}</td>
                                    <td class="entry-value" class:warn={entry.warn}>
                                        {entry.value}
                                    </td>
                                </tr>
                            {/each}
                        </tbody>
                    </table>
                </div>
            {/if}
        </div>
    {/each}
</div>

<style>
    .debug-page {
        max-width: 700px;
        margin: 0 auto;
        padding: 2rem 1rem;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        color: #e0e0e0;
    }

    h2 {
        margin: 0 0 0.25rem;
        font-size: 1.5rem;
    }

    .subtitle {
        color: #999;
        margin: 0 0 1rem;
        font-size: 0.9rem;
    }

    .actions {
        display: flex;
        gap: 0.5rem;
        margin-bottom: 1rem;
    }

    .actions button {
        padding: 0.4rem 0.9rem;
        border: 1px solid #555;
        border-radius: 4px;
        background: #2a2a2a;
        color: #e0e0e0;
        cursor: pointer;
        font-size: 0.85rem;
    }

    .actions button:hover {
        background: #3a3a3a;
    }

    .accordion-item {
        border: 1px solid #444;
        border-radius: 6px;
        margin-bottom: 0.5rem;
        overflow: hidden;
    }

    .accordion-header {
        width: 100%;
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0.7rem 1rem;
        border: none;
        background: #2a2a2a;
        color: #e0e0e0;
        cursor: pointer;
        font-size: 0.95rem;
        font-weight: 600;
        text-align: left;
    }

    .accordion-header:hover {
        background: #333;
    }

    .chevron {
        font-size: 0.7rem;
        transition: transform 0.2s;
        transform: rotate(180deg);
    }

    .chevron.open {
        transform: rotate(0deg);
    }

    .accordion-body {
        padding: 0.5rem 1rem 0.75rem;
        background: #1e1e1e;
    }

    table {
        width: 100%;
        border-collapse: collapse;
    }

    .entry-label {
        font-weight: 600;
        padding: 0.3rem 1rem 0.3rem 0;
        white-space: nowrap;
        vertical-align: top;
        font-size: 0.9rem;
    }

    .entry-value {
        padding: 0.3rem 0;
        word-break: break-all;
        font-size: 0.9rem;
    }

    .warn {
        color: #f0ad4e;
        font-weight: 600;
    }
</style>
