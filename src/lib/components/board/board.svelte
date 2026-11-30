<script lang="ts">
    import { ModalHeader, ModalBody } from '@sveltestrap/sveltestrap';
    import { boardManager } from '$lib/managers/board_manager.svelte';
    import { modalsManager } from '$lib/managers/modals_manager.svelte';
    import type { ModalContext } from '$lib/types/view';
    import { onMount, onDestroy } from 'svelte';
    import BoardMainView from './board_main_view.svelte';
    import BoardSectionView from './board_section_view.svelte';
    import BoardThreadView from './board_thread_view.svelte';
    import BoardThreadForm from './board_thread_form.svelte';
    import BoardSectionForm from './board_section_form.svelte';
    import BoardOrderView from './board_order_view.svelte';

    interface Props {
        modal_context: ModalContext;
    }

    const { modal_context }: Props = $props();

    let is_mounted = $state(false);

    const manager = $derived({
        current_view: boardManager.current_view,
        sections: boardManager.sections,
        current_section: boardManager.current_section,
        current_thread: boardManager.current_thread,
        is_loading: boardManager.is_loading,
        is_initial_load: boardManager.is_initial_load,
        error_message: boardManager.error_message,
        editing_section: boardManager.editing_section,
        order_items: boardManager.order_items,
        order_context: boardManager.order_context,
        order_parent_id: boardManager.order_parent_id
    });

    /** Build breadcrumb segments */
    const breadcrumbs = $derived.by(() => {
        const crumbs: Array<{ label: string; action: (() => void) | null }> = [
            { label: 'Bacheca', action: () => boardManager.showSections() }
        ];

        const view = manager.current_view;

        if (view === 'section_detail' || view === 'create_thread' || view === 'edit_thread' || view === 'order_threads') {
            const section = manager.current_section;
            if (section?.breadcrumb?.macrosection) {
                crumbs.push({
                    label: section.breadcrumb.macrosection.title,
                    action: null
                });
            }
            crumbs.push({
                label: section?.title ?? '',
                action: () => { if (section) boardManager.showSectionDetail(section); }
            });
        }

        if (view === 'thread_detail') {
            const thread_data = manager.current_thread;
            if (thread_data?.breadcrumb?.macrosection) {
                crumbs.push({
                    label: thread_data.breadcrumb.macrosection.title,
                    action: null
                });
            }
            if (thread_data?.breadcrumb?.subsection) {
                // Find section in loaded sections to navigate back
                const sub_id = thread_data.breadcrumb.subsection.id;
                crumbs.push({
                    label: thread_data.breadcrumb.subsection.title,
                    action: () => {
                        const section = findSectionInTree(sub_id);
                        if (section) boardManager.showSectionDetail(section);
                    }
                });
            }
            if (thread_data?.thread) {
                crumbs.push({ label: thread_data.thread.title, action: null });
            }
        }

        return crumbs;
    });

    /** Find a section in the sections tree by ID */
    const findSectionInTree = (id: number) => {
        for (const macro of manager.sections) {
            if (macro.id === id) return macro;
            if (macro.subsections) {
                const sub = macro.subsections.find(s => s.id === id);
                if (sub) return sub;
            }
        }
        return null;
    };

    /** Close the board modal */
    const handleClose = () => {
        modal_context.reject();
    };

    /** Handle order save */
    const handleOrderSave = async (ordered_ids: number[]) => {
        if (manager.order_context === 'macrosections') {
            await boardManager.updateSectionOrder({ order: ordered_ids });
        } else if (manager.order_context === 'subsections' && manager.order_parent_id) {
            await boardManager.updateSectionOrder({
                parent_id: manager.order_parent_id,
                order: ordered_ids
            });
        } else if (manager.order_context === 'pinned_threads' && manager.current_section) {
            await boardManager.updatePinnedThreadOrder({
                section_id: manager.current_section.id,
                order: ordered_ids
            });
        }
    };

    /** Handle order cancel */
    const handleOrderCancel = () => {
        if (manager.order_context === 'pinned_threads' && manager.current_section) {
            boardManager.showSectionDetail(manager.current_section);
        } else {
            boardManager.showSections();
        }
    };

    onMount(() => {
        const initialize = async () => {
            await boardManager.loadSections();
            boardManager.connectSSE();
            is_mounted = true;
        };
        initialize();
    });

    onDestroy(() => {
        boardManager.disconnectSSE();
    });
</script>

<ModalHeader toggle={handleClose}>
    <nav class="board-breadcrumb" aria-label="Navigazione bacheca">
        {#each breadcrumbs as crumb, i}
            {#if i > 0}
                <span class="breadcrumb-separator">/</span>
            {/if}
            {#if crumb.action && i < breadcrumbs.length - 1}
                <button class="breadcrumb-link" onclick={crumb.action}>
                    {crumb.label}
                </button>
            {:else}
                <span class="breadcrumb-current">{crumb.label}</span>
            {/if}
        {/each}
    </nav>
</ModalHeader>

<ModalBody>
    {#if !is_mounted}
        <div class="board-loading">
            <div class="spinner-border text-primary mb-3" role="status">
                <span class="visually-hidden">Caricamento...</span>
            </div>
            <p class="board-loading-text">Caricamento bacheca...</p>
        </div>
    {:else}
        <div class="board-container">
            {#if manager.error_message}
                <div class="board-error">
                    <small>{manager.error_message}</small>
                    <button class="btn btn-sm btn-link" onclick={() => boardManager.clearError()}>
                        Chiudi
                    </button>
                </div>
            {/if}

            {#if manager.current_view === 'sections'}
                <BoardMainView />
            {:else if manager.current_view === 'section_detail'}
                <BoardSectionView />
            {:else if manager.current_view === 'thread_detail'}
                <BoardThreadView />
            {:else if manager.current_view === 'create_thread' || manager.current_view === 'edit_thread'}
                <BoardThreadForm />
            {:else if manager.current_view === 'create_section' || manager.current_view === 'edit_section'}
                <BoardSectionForm />
            {:else if manager.current_view === 'order_sections' || manager.current_view === 'order_threads'}
                <BoardOrderView
                    items={manager.order_items}
                    onsave={handleOrderSave}
                    oncancel={handleOrderCancel}
                />
            {/if}
        </div>
    {/if}
</ModalBody>

<style>
    .board-container {
        min-height: 50dvh;
    }

    .board-loading {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 50dvh;
    }

    .board-loading-text {
        color: var(--bs-secondary);
    }

    .board-error {
        padding: 0.5rem 1rem;
        margin-bottom: 1rem;
        background-color: var(--bs-danger-bg-subtle);
        border: 1px solid var(--bs-danger-border-subtle);
        border-radius: 0.375rem;
        color: var(--bs-danger);
        display: flex;
        justify-content: space-between;
        align-items: center;
    }

    .board-breadcrumb {
        display: flex;
        align-items: center;
        gap: 0.25rem;
        flex-wrap: wrap;
    }

    .breadcrumb-separator {
        color: var(--bs-secondary);
        margin: 0 0.15rem;
    }

    .breadcrumb-link {
        background: none;
        border: none;
        padding: 0;
        color: var(--bs-primary);
        cursor: pointer;
        font-size: inherit;
        font-weight: inherit;
    }

    .breadcrumb-link:hover {
        text-decoration: underline;
    }

    .breadcrumb-current {
        color: var(--bs-body-color);
        font-weight: 600;
    }
</style>
