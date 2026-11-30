<script lang="ts">
    import {
        Badge,
        Button,
        Icon,
        Input,
        Pagination,
        PaginationItem,
        PaginationLink
    } from "@sveltestrap/sveltestrap";
    import { boardManager } from "$lib/managers/board_manager.svelte";
    import { BOARD_THREADS_PER_PAGE_OPTIONS } from "$lib/config/board";
    import type { BoardThreadListItem } from "$lib/types/board";
    import Tooltip from "$components/ui/tooltip.svelte";

    const manager = $derived({
        current_section: boardManager.current_section,
        threads: boardManager.threads,
        threads_total_count: boardManager.threads_total_count,
        threads_page: boardManager.threads_page,
        threads_per_page: boardManager.threads_per_page,
        search_query: boardManager.search_query,
        is_loading: boardManager.is_loading
    });

    const is_moderator = $derived(
        manager.current_section ? boardManager.isModerator(manager.current_section) : false
    );

    const total_pages = $derived(
        Math.ceil(manager.threads_total_count / manager.threads_per_page) || 1
    );

    const has_pinned = $derived(manager.threads.some((t) => t.is_pinned));

    let search_timeout: ReturnType<typeof setTimeout> | null = null;
    let search_input = $state("");

    /** Debounced search */
    const handleSearchInput = (event: Event) => {
        const value = (event.target as HTMLInputElement).value;
        search_input = value;
        if (search_timeout) clearTimeout(search_timeout);
        search_timeout = setTimeout(() => {
            boardManager.setSearchQuery(value);
        }, 300);
    };

    /** Format relative time */
    const formatRelativeTime = (date: Date): string => {
        const now = new Date();
        const diff_ms = now.getTime() - new Date(date).getTime();
        const diff_minutes = Math.floor(diff_ms / 60000);
        const diff_hours = Math.floor(diff_minutes / 60);
        const diff_days = Math.floor(diff_hours / 24);

        if (diff_minutes < 1) return "ora";
        if (diff_minutes < 60) return `${diff_minutes}min fa`;
        if (diff_hours < 24) return `${diff_hours}h fa`;
        if (diff_days < 7) return `${diff_days}g fa`;
        return new Date(date).toLocaleDateString("it-IT", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        });
    };

    /** Handle per-page change */
    const handlePerPageChange = (event: Event) => {
        const value = parseInt((event.target as HTMLSelectElement).value);
        boardManager.setPerPage(value);
    };

    /** Toggle thread notifications */
    const handleToggleThreadNotification = async (thread: BoardThreadListItem, event: Event) => {
        event.stopPropagation();
        await boardManager.toggleThreadNotifications(thread.id, !thread.notifications_enabled);
    };

    /** Toggle thread read/unread status */
    const handleToggleReadStatus = async (thread: BoardThreadListItem, event: Event) => {
        event.stopPropagation();
        if (thread.unread_count > 0) {
            await boardManager.markThreadRead(thread.id);
        } else {
            await boardManager.markThreadUnread(thread.id);
        }
    };

    /** Build visible page numbers */
    const visible_pages = $derived.by(() => {
        const pages: number[] = [];
        const max_visible = 5;
        let start = Math.max(1, manager.threads_page - Math.floor(max_visible / 2));
        let end = Math.min(total_pages, start + max_visible - 1);

        if (end - start + 1 < max_visible) {
            start = Math.max(1, end - max_visible + 1);
        }

        for (let i = start; i <= end; i++) {
            pages.push(i);
        }
        return pages;
    });
</script>

<div class="section-view" class:loading={manager.is_loading}>
    <!-- Toolbar -->
    <div class="section-toolbar">
        <div class="toolbar-left">
            <Button color="primary" size="sm" onclick={() => boardManager.showCreateThread()}>
                Nuovo Thread
            </Button>
            {#if is_moderator && has_pinned}
                <Button
                    id="pinned-order-btn"
                    color="secondary"
                    size="sm"
                    class="btn-icon"
                    outline
                    onclick={() => boardManager.showOrderPinnedThreads()}>
                    <Icon name="arrows-move" />
                </Button>
                <Tooltip target="pinned-order-btn" placement="top" content="Riordina Fissati" />
            {/if}
        </div>
        <div class="toolbar-right">
            <Input
                type="search"
                placeholder="Cerca thread..."
                value={search_input}
                oninput={handleSearchInput}
                bsSize="sm" />
        </div>
    </div>

    <!-- Thread list -->
    {#if manager.threads.length === 0 && !manager.is_loading}
        <div class="thread-list-empty">
            <p>Nessun thread trovato.</p>
        </div>
    {/if}

    <div class="thread-list">
        {#each manager.threads as thread (thread.id)}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div
                class="thread-item"
                class:pinned={thread.is_pinned}
                onclick={() => boardManager.showThreadDetail(thread.id)}
                onkeydown={(e: KeyboardEvent) => {
                    if (e.key === "Enter") boardManager.showThreadDetail(thread.id);
                }}
                role="button"
                tabindex="0"
                aria-label="Apri thread {thread.title}">
                <div class="thread-left">
                    {#if thread.is_pinned}
                        <span class="pin-icon" title="Fissato"><Icon name="pin-angle-fill" /></span>
                    {/if}
                    <div class="thread-info">
                        <span class="thread-title">{thread.title}</span>
                        <small class="thread-meta">
                            {#if thread.author}
                                <span class="thread-author">{thread.author.name}</span>
                                <span class="meta-separator">-</span>
                            {/if}
                            <span>ultimo msg: {formatRelativeTime(thread.last_message_at)}</span>
                        </small>
                        {#if thread.last_message_preview}
                            <small class="thread-preview">{thread.last_message_preview}</small>
                        {/if}
                    </div>
                </div>
                <div class="thread-right">
                    {#if thread.unread_count > 0}
                        <Badge color="primary">
                            {boardManager.formatUnreadCount(thread.unread_count)}
                        </Badge>
                    {/if}
                    <Button
                        id="thread-read-{thread.id}"
                        size="sm"
                        class="btn-icon"
                        color="light"
                        outline
                        onclick={(e: MouseEvent) => handleToggleReadStatus(thread, e)}
                        aria-label={thread.unread_count > 0
                            ? "Segna come letto"
                            : "Segna come non letto"}>
                        {#if thread.unread_count > 0}
                            <Icon name="envelope-fill" />
                        {:else}
                            <Icon name="envelope-open-fill" />
                        {/if}
                    </Button>
                    <Tooltip target="thread-read-{thread.id}" placement="top"
                        content={thread.unread_count > 0 ? "Segna come letto" : "Segna come non letto"} />
                    <Button
                        id="thread-notif-{thread.id}"
                        size="sm"
                        class="btn-icon"
                        color="light"
                        outline
                        onclick={(e: MouseEvent) => handleToggleThreadNotification(thread, e)}
                        aria-label={thread.notifications_enabled
                            ? "Disattiva notifiche"
                            : "Attiva notifiche"}>
                        {#if thread.notifications_enabled}<Icon name="bell-fill" />{:else}<Icon
                                name="bell-slash-fill" />{/if}
                    </Button>
                    <Tooltip target="thread-notif-{thread.id}" placement="top"
                        content={thread.notifications_enabled ? "Disattiva notifiche" : "Attiva notifiche"} />
                </div>
            </div>
        {/each}
    </div>

    <!-- Pagination -->
    {#if manager.threads_total_count > 0}
        <div class="section-pagination">
            <div class="pagination-info">
                <label class="per-page-label">
                    Righe per pagina:
                    <select
                        class="form-select form-select-sm per-page-select"
                        onchange={handlePerPageChange}>
                        {#each BOARD_THREADS_PER_PAGE_OPTIONS as opt}
                            <option value={opt} selected={opt === manager.threads_per_page}>
                                {opt}
                            </option>
                        {/each}
                    </select>
                </label>
                <small class="pagination-text">
                    Pagina {manager.threads_page} di {total_pages}
                    ({manager.threads_total_count} thread)
                </small>
            </div>
            {#if total_pages > 1}
                <Pagination size="sm">
                    <PaginationItem disabled={manager.threads_page === 1}>
                        <PaginationLink
                            first
                            href={undefined}
                            onclick={() => boardManager.goToPage(1)} />
                    </PaginationItem>
                    <PaginationItem disabled={manager.threads_page === 1}>
                        <PaginationLink
                            previous
                            href={undefined}
                            onclick={() => boardManager.goToPage(manager.threads_page - 1)} />
                    </PaginationItem>
                    {#each visible_pages as page}
                        <PaginationItem active={page === manager.threads_page}>
                            <PaginationLink
                                href={undefined}
                                onclick={() => boardManager.goToPage(page)}>
                                {page}
                            </PaginationLink>
                        </PaginationItem>
                    {/each}
                    <PaginationItem disabled={manager.threads_page === total_pages}>
                        <PaginationLink
                            next
                            href={undefined}
                            onclick={() => boardManager.goToPage(manager.threads_page + 1)} />
                    </PaginationItem>
                    <PaginationItem disabled={manager.threads_page === total_pages}>
                        <PaginationLink
                            last
                            href={undefined}
                            onclick={() => boardManager.goToPage(total_pages)} />
                    </PaginationItem>
                </Pagination>
            {/if}
        </div>
    {/if}
</div>

<style>
    .section-view {
        transition: opacity 0.2s;
    }

    .section-view.loading {
        opacity: 0.6;
        pointer-events: none;
    }

    .section-toolbar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.5rem;
        margin-bottom: 1rem;
        flex-wrap: wrap;
    }

    .toolbar-left {
        display: flex;
        gap: 0.5rem;
    }

    .toolbar-right {
        min-width: 200px;
        max-width: 300px;
    }

    .thread-list-empty {
        text-align: center;
        padding: 2rem;
        color: var(--bs-secondary);
    }

    .thread-list {
        display: flex;
        flex-direction: column;
        border: 1px solid var(--bs-border-color);
        border-radius: 0.375rem;
        overflow: hidden;
    }

    .thread-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0.6rem 1rem;
        border-bottom: 1px solid var(--bs-border-color);
        cursor: pointer;
        transition: background-color 0.15s;
        background: none;
        border-left: none;
        border-right: none;
        border-top: none;
        text-align: left;
        width: 100%;
        font-size: inherit;
    }

    .thread-item:last-child {
        border-bottom: none;
    }

    .thread-item:hover {
        background-color: var(--bs-tertiary-bg);
    }

    .thread-item.pinned {
        background-color: var(--bs-info-bg-subtle);
    }

    .thread-item.pinned:hover {
        background-color: var(--bs-info-bg-subtle);
        filter: brightness(0.97);
    }

    .thread-left {
        display: flex;
        align-items: flex-start;
        gap: 0.5rem;
        flex: 1;
        min-width: 0;
    }

    .pin-icon {
        flex-shrink: 0;
        font-size: 0.85rem;
    }

    .thread-info {
        display: flex;
        flex-direction: column;
        min-width: 0;
    }

    .thread-title {
        font-weight: 500;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .thread-meta {
        color: var(--bs-secondary);
        display: flex;
        gap: 0.25rem;
    }

    .meta-separator {
        color: var(--bs-secondary);
    }

    .thread-preview {
        color: var(--bs-secondary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 300px;
    }

    .thread-right {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex-shrink: 0;
    }

    .section-pagination {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.5rem;
        margin-top: 1rem;
    }

    .pagination-info {
        display: flex;
        justify-content: space-between;
        align-items: center;
        width: 100%;
        gap: 1rem;
    }

    .per-page-label {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-size: 0.85rem;
        color: var(--bs-secondary);
    }

    .per-page-select {
        width: auto;
        display: inline-block;
    }

    .pagination-text {
        color: var(--bs-secondary);
    }
</style>
