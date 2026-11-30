<script lang="ts">
    import { Button, ModalBody, ModalFooter, ModalHeader, Spinner } from '@sveltestrap/sveltestrap';
    import { onDestroy, onMount, tick } from 'svelte';
    import type { ModalContext } from '$lib/types/view';
    import type { GameManualData, ManualSection } from '$lib/types/game_manual';
    import { MANUAL_HIGHLIGHT_CLASS } from '$config/game_manual_client';
    import {
        findActiveSectionId,
        findManualEntry,
        getSectionAncestorIds
    } from '$lib/utils/game_manual';

    interface SidebarNode {
        section: ManualSection;
        children: SidebarNode[];
    }

    interface Props {
        modal_context: ModalContext<void>;
        search_text?: string;
    }

    const { modal_context, search_text }: Props = $props();

    let data: GameManualData | null = $state(null);
    let is_loading = $state(true);
    let error_message = $state('');
    let active_section_id = $state('');
    let sidebar_open = $state(true);
    /** Set of IDs of accordion nodes that are currently expanded */
    let expanded_ids: Set<string> = $state(new Set());
    let content_element: HTMLDivElement | undefined = $state();
    let sidebar_element: HTMLElement | undefined = $state();
    let spy_frame_id: number | null = null;

    /**
     * Build a tree of sidebar nodes from a flat sections list.
     * h2 becomes root, h3 becomes child of h2, h4+ becomes child of h3.
     */
    const buildSidebarTree = (sections: ManualSection[]): SidebarNode[] => {
        const roots: SidebarNode[] = [];
        const stack: SidebarNode[] = [];

        for (const section of sections) {
            const node: SidebarNode = { section, children: [] };

            // Pop stack until we find a parent with lower level number
            while (stack.length > 0 && stack[stack.length - 1].section.level >= section.level) {
                stack.pop();
            }

            if (stack.length === 0) {
                roots.push(node);
            } else {
                stack[stack.length - 1].children.push(node);
            }

            stack.push(node);
        }

        return roots;
    };

    /** Fetch manual data from the API */
    const fetchManual = async () => {
        is_loading = true;
        error_message = '';
        try {
            const response = await fetch('/api/manual');
            if (!response.ok) throw new Error(`Errore ${response.status}`);
            data = await response.json();
            if (data && data.sections.length > 0) {
                active_section_id = data.sections[0].id;
                // Expand only the first root node by default
                const first_root = data.sections.find(s => s.level === data!.sections[0].level);
                expanded_ids = first_root ? new Set([first_root.id]) : new Set();
            }
        } catch (err) {
            error_message = 'Impossibile caricare il manuale. Riprova più tardi.';
            console.error('Game manual fetch error:', JSON.stringify(err, null, 5));
        } finally {
            is_loading = false;
        }
        await revealSearchedEntry();
    };

    /** Scroll to and highlight the manual entry matching search_text, if any */
    const revealSearchedEntry = async () => {
        if (!search_text || !data) return;
        await tick();
        if (!content_element) return;
        const entry = findManualEntry(content_element, search_text);
        if (!entry) return;
        entry.classList.add(MANUAL_HIGHLIGHT_CLASS);
        entry.scrollIntoView({ block: 'start' });
        updateActiveSection();
        await revealActiveSectionInSidebar();
    };

    /** Mark as active the section currently at the top of the content */
    const updateActiveSection = () => {
        spy_frame_id = null;
        if (!data || !content_element) return;
        const section_id = findActiveSectionId(content_element, data.sections);
        if (!section_id) return;
        active_section_id = section_id;
    };

    /** Throttle the scroll spy to one update per frame */
    const handleContentScroll = () => {
        if (spy_frame_id !== null) return;
        spy_frame_id = requestAnimationFrame(updateActiveSection);
    };

    /** Expand the sidebar down to the active section and bring it into view */
    const revealActiveSectionInSidebar = async () => {
        if (!data || !active_section_id) return;
        const ancestor_ids = getSectionAncestorIds(data.sections, active_section_id);
        expanded_ids = new Set([...expanded_ids, ...ancestor_ids]);
        await tick();
        const active_link = sidebar_element?.querySelector<HTMLElement>('[aria-current="location"]');
        active_link?.scrollIntoView({ block: 'nearest' });
    };

    /** Scroll content area to the heading with the given ID */
    const scrollToSection = (id: string) => {
        active_section_id = id;
        const el = document.getElementById(id);
        if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    /** Toggle accordion expansion for a node that has children */
    const toggleExpanded = (id: string, event: MouseEvent) => {
        event.stopPropagation();
        const next = new Set(expanded_ids);
        if (next.has(id)) {
            next.delete(id);
        } else {
            next.add(id);
        }
        expanded_ids = next;
    };

    const handleClose = () => {
        modal_context.reject();
    };

    let sidebar_tree: SidebarNode[] = $derived.by(() => {
        if (!data) return [];
        return buildSidebarTree(data.sections);
    });

    onMount(() => {
        fetchManual();
    });

    onDestroy(() => {
        if (spy_frame_id !== null) cancelAnimationFrame(spy_frame_id);
    });
</script>

{#snippet sidebarNode(node: SidebarNode, depth: number)}
    {@const has_children = node.children.length > 0}
    {@const is_expanded = expanded_ids.has(node.section.id)}
    {@const is_active = active_section_id === node.section.id}

    <li>
        <div
            class="section-row"
            class:active={is_active}
            style:--depth={depth}>
            <button
                class="section-link"
                onclick={() => scrollToSection(node.section.id)}
                aria-current={is_active ? 'location' : undefined}>
                {node.section.title}
            </button>
            {#if has_children}
                <button
                    class="expand-btn"
                    onclick={(e) => toggleExpanded(node.section.id, e)}
                    aria-label={is_expanded ? 'Comprimi' : 'Espandi'}
                    aria-expanded={is_expanded}>
                    <span class="chevron" class:rotated={is_expanded}>›</span>
                </button>
            {/if}
        </div>

        {#if has_children && is_expanded}
            <ul class="child-list">
                {#each node.children as child (child.section.id)}
                    {@render sidebarNode(child, depth + 1)}
                {/each}
            </ul>
        {/if}
    </li>
{/snippet}

<ModalHeader toggle={handleClose}>Manuale di Gioco</ModalHeader>

<ModalBody class="p-0">
    <div class="manual-layout">
        <!-- Sidebar toggle (mobile only) -->
        <button
            class="sidebar-toggle"
            onclick={() => (sidebar_open = !sidebar_open)}
            aria-label={sidebar_open ? 'Chiudi indice' : 'Apri indice'}>
            {sidebar_open ? '✕ Chiudi indice' : '☰ Indice'}
        </button>

        {#if sidebar_open}
            <nav class="manual-sidebar" aria-label="Indice manuale" bind:this={sidebar_element}>
                {#if data}
                    <ul class="section-list">
                        {#each sidebar_tree as node (node.section.id)}
                            {@render sidebarNode(node, 0)}
                        {/each}
                    </ul>
                {:else if !is_loading}
                    <p class="sidebar-empty">Nessuna sezione disponibile</p>
                {/if}
            </nav>
        {/if}

        <div
            class="manual-content"
            bind:this={content_element}
            onscroll={handleContentScroll}
            onscrollend={revealActiveSectionInSidebar}>
            {#if is_loading}
                <div class="state-wrapper">
                    <Spinner />
                    <span>Caricamento manuale...</span>
                </div>
            {:else if error_message}
                <div class="state-wrapper">
                    <p>{error_message}</p>
                    <Button color="secondary" size="sm" onclick={fetchManual}>Riprova</Button>
                </div>
            {:else if data}
                <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                {@html data.html}
            {/if}
        </div>
    </div>
</ModalBody>

<ModalFooter>
    <Button color="secondary" onclick={handleClose}>Chiudi</Button>
</ModalFooter>

<style>
    .manual-layout {
        display: flex;
        height: 75dvh;
        overflow: hidden;
        position: relative;
    }

    /* ── Sidebar toggle (mobile only) ── */
    .sidebar-toggle {
        display: none;
        position: static;
        margin: 0.5rem;
        align-self: flex-start;
        background: var(--gold);
        color: var(--on-gold);
        border: none;
        border-radius: 0.25rem;
        padding: 0.25rem 0.75rem;
        font-size: 0.85rem;
        cursor: pointer;
    }

    /* ── Sidebar ── */
    .manual-sidebar {
        width: 260px;
        min-width: 260px;
        border-right: 1px solid var(--bs-border-color);
        overflow-y: auto;
        padding: 0.75rem 0;
        background: var(--bs-body-bg);
    }

    .section-list,
    .child-list {
        list-style: none;
        margin: 0;
        padding: 0;
    }

    .section-row {
        display: flex;
        align-items: stretch;
        padding-left: calc(var(--depth, 0) * 1rem);
    }

    .section-row.active .section-link {
        background-color: var(--gold-tint);
        color: var(--gold-light);
        font-weight: 500;
    }

    .section-link {
        flex: 1;
        text-align: left;
        background: transparent;
        border: none;
        padding: 0.35rem 0.75rem;
        cursor: pointer;
        color: var(--bs-body-color);
        font-size: 0.88rem;
        line-height: 1.3;
        transition: background-color 0.15s ease;
        min-width: 0;
        word-break: break-word;
    }

    .section-link:hover {
        background-color: var(--bs-secondary-bg);
    }

    .section-row.active .section-link:hover {
        background-color: var(--bs-primary);
    }

    .expand-btn {
        flex-shrink: 0;
        background: transparent;
        border: none;
        padding: 0 0.5rem;
        cursor: pointer;
        color: var(--bs-secondary);
        display: flex;
        align-items: center;
        transition: color 0.15s ease;
    }

    .expand-btn:hover {
        color: var(--bs-body-color);
    }

    .chevron {
        display: inline-block;
        font-size: 1rem;
        line-height: 1;
        transition: transform 0.2s ease;
        transform: rotate(0deg);
    }

    .chevron.rotated {
        transform: rotate(90deg);
    }

    .sidebar-empty {
        padding: 1rem;
        color: var(--bs-secondary);
        font-size: 0.9rem;
    }

    /* ── Main content ── */
    .manual-content {
        flex: 1;
        overflow-y: auto;
        padding: 1.5rem 2rem;
        color: var(--bs-body-color);
    }

    .state-wrapper {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 1rem;
        height: 100%;
        color: var(--bs-secondary);
    }

    /* ── Google Docs content styles ── */
    .manual-content :global(*) {
        font-family: inherit !important;
    }

    /* Reset Google Docs default colors on structural elements only;
       inline color/background on <span> etc. are preserved intentionally */
    .manual-content :global(h1),
    .manual-content :global(h2),
    .manual-content :global(h3),
    .manual-content :global(h4),
    .manual-content :global(h5),
    .manual-content :global(h6),
    .manual-content :global(p),
    .manual-content :global(li),
    .manual-content :global(td),
    .manual-content :global(th) {
        background-color: transparent !important;
    }

    .manual-content :global(h1) {
        font-size: 1.6rem;
        margin-top: 2rem;
        margin-bottom: 0.75rem;
        padding-bottom: 0.5rem;
        border-bottom: 2px solid var(--bs-border-color);
    }

    .manual-content :global(h2) {
        font-size: 1.3rem;
        margin-top: 1.75rem;
        margin-bottom: 0.5rem;
    }

    .manual-content :global(h3) {
        font-size: 1.1rem;
        margin-top: 1.25rem;
        margin-bottom: 0.4rem;
    }

    .manual-content :global(h4),
    .manual-content :global(h5),
    .manual-content :global(h6) {
        font-size: 1rem;
        margin-top: 1rem;
        margin-bottom: 0.35rem;
    }

    .manual-content :global(h1:first-child),
    .manual-content :global(h2:first-child) {
        margin-top: 0;
    }

    .manual-content :global(p) {
        margin-bottom: 0.75rem;
        line-height: 1.6;
    }

    .manual-content :global(ul),
    .manual-content :global(ol) {
        padding-left: 1.5rem;
        margin-bottom: 0.75rem;
    }

    .manual-content :global(li) {
        margin-bottom: 0.4rem;
        line-height: 1.6;
    }

    .manual-content :global(table) {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 1rem;
    }

    .manual-content :global(td),
    .manual-content :global(th) {
        border: 1px solid var(--bs-border-color);
        padding: 0.5rem 0.75rem;
    }

    .manual-content :global(th) {
        background-color: var(--bs-secondary-bg) !important;
        font-weight: 600;
    }

    .manual-content :global(.manual-highlight) {
        background-color: var(--gold-tint) !important;
        outline: var(--stroke-hairline) solid var(--gold);
        outline-offset: 0.25rem;
        scroll-margin-top: 1rem;
    }

    .manual-content :global(a) {
        color: var(--bs-link-color) !important;
    }

    /* ── Mobile ── */
    @media (max-width: 768px) {
        .manual-layout {
            flex-direction: column;
            height: 80dvh;
        }

        .sidebar-toggle {
            display: block;
        }

        .manual-sidebar {
            width: 100%;
            min-width: unset;
            border-right: none;
            border-bottom: 1px solid var(--bs-border-color);
            max-height: 40%;
            padding-top: 0;
        }

        .manual-content {
            padding: 1rem;
        }
    }
</style>
