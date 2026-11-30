<script lang="ts">
    import {
        Button,
        Icon,
        Pagination,
        PaginationItem,
        PaginationLink,
        Tooltip
    } from "@sveltestrap/sveltestrap";
    import { boardManager } from "$lib/managers/board_manager.svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import type { BoardMessageResponse } from "$lib/types/board";
    import BoardMessage from "./board_message.svelte";
    import BoardMessageForm from "./board_message_form.svelte";

    const manager = $derived({
        current_thread: boardManager.current_thread,
        is_loading: boardManager.is_loading
    });

    const thread = $derived(manager.current_thread?.thread ?? null);
    const messages = $derived(manager.current_thread?.messages ?? []);
    const is_moderator = $derived(manager.current_thread?.is_moderator ?? false);
    const total_messages = $derived(manager.current_thread?.total_messages ?? 0);
    const current_page = $derived(manager.current_thread?.page ?? 1);
    const per_page = $derived(manager.current_thread?.per_page ?? 20);
    const total_pages = $derived(Math.ceil(total_messages / per_page) || 1);

    let quoted_message: BoardMessageResponse | null = $state(null);

    /** Build visible page numbers */
    const visible_pages = $derived.by(() => {
        const pages: number[] = [];
        const max_visible = 5;
        let start = Math.max(1, current_page - Math.floor(max_visible / 2));
        let end = Math.min(total_pages, start + max_visible - 1);

        if (end - start + 1 < max_visible) {
            start = Math.max(1, end - max_visible + 1);
        }

        for (let i = start; i <= end; i++) {
            pages.push(i);
        }
        return pages;
    });

    /** Handle quoting a message */
    const handleQuote = (message: BoardMessageResponse) => {
        quoted_message = message;
    };

    /** Handle editing a message via modal */
    const handleEdit = async (message: BoardMessageResponse) => {
        if (!thread) return;

        try {
            const html = await modalsManager.openModal<string>("edit_board_message", "lg", {
                initial_html: message.message_html
            });

            if (message.is_first_message) {
                await boardManager.updateThread(thread.id, { message: html });
            } else {
                await boardManager.updateReply(thread.id, message.id, { message: html });
            }
        } catch {
            // Modal cancelled
        }
    };

    /** Handle deleting a message */
    const handleDelete = async (message: BoardMessageResponse) => {
        if (!thread) return;

        try {
            await modalsManager.openModal("confirmation", "sm", {
                message: "Eliminare questo messaggio?"
            });
        } catch (e) {
            return;
        }

        if (message.is_first_message) {
            // Deleting first message = deleting thread
            await boardManager.deleteThread(thread.id);
        } else {
            await boardManager.deleteReply(thread.id, message.id);
        }
    };

    /** Handle reporting a message */
    const handleReport = async (message: BoardMessageResponse) => {
        try {
            const reason = await modalsManager.openModal<string>("text_input", "md", {
                title: "Segnala Messaggio",
                label: "Motivo della segnalazione (opzionale)",
                placeholder: "Descrivi il motivo...",
                min_length: 0,
                max_length: 500
            });
            await boardManager.reportMessage({ message_id: message.id, reason });
        } catch {
            // User cancelled
        }
    };

    /** Handle submitting a new reply */
    const handleReplySubmit = async (html: string, quoted_message_id?: number) => {
        if (!thread) return;

        await boardManager.createReply(thread.id, {
            message: html,
            quoted_message_id
        });
        quoted_message = null;
    };

    /** Handle mark as unread */
    let is_marked_unread = $state(false);

    /** Mark the thread as unread */
    const handleMarkUnread = async () => {
        if (!thread) return;
        await boardManager.markThreadUnread(thread.id);
        is_marked_unread = true;
    };

    /** Cancel quote */
    const handleCancelQuote = () => {
        quoted_message = null;
    };
</script>

<div class="thread-view" class:loading={manager.is_loading}>
    {#if thread}
        <!-- Thread header -->
        <div class="thread-header">
            <h5 class="thread-title">
                {#if thread.is_pinned}
                    <span class="pin-icon"><Icon name="pin-angle-fill" /></span>
                {/if}
                {thread.title}
            </h5>
            <div class="thread-actions">
                <Button
                    id="thread-mark-unread"
                    size="sm"
                    class="btn-icon"
                    color="light"
                    onclick={handleMarkUnread}
                    disabled={is_marked_unread}>
                    {#if is_marked_unread}
                        <Icon name="envelope-open-fill" />
                    {:else}
                        <Icon name="envelope-fill" />
                    {/if}
                </Button>
                <Tooltip target="thread-mark-unread" placement="top">
                    {is_marked_unread ? "Segnato come letto" : "Segna come non letto"}
                </Tooltip>
                {#if is_moderator}
                    <Button
                        id="thread-edit"
                        size="sm"
                        class="btn-icon"
                        color="light"
                        onclick={() => boardManager.showEditThread(thread.id)}>
                        <Icon name="pencil-fill" />
                    </Button>
                    <Tooltip target="thread-edit" placement="top">Modifica</Tooltip>
                {/if}
            </div>
        </div>

        <!-- Messages -->
        <div class="messages-list">
            {#each messages as message (message.id)}
                <BoardMessage
                    {message}
                    {is_moderator}
                    edit_time_limit_seconds={manager.current_thread?.edit_time_limit_seconds ?? 300}
                    onquote={handleQuote}
                    onedit={handleEdit}
                    ondelete={handleDelete}
                    onreport={handleReport} />
            {/each}
        </div>

        <!-- Pagination -->
        {#if total_pages > 1}
            <div class="thread-pagination">
                <Pagination size="sm">
                    <PaginationItem disabled={current_page === 1}>
                        <PaginationLink
                            first
                            href={undefined}
                            onclick={() => boardManager.goToMessagePage(1)} />
                    </PaginationItem>
                    <PaginationItem disabled={current_page === 1}>
                        <PaginationLink
                            previous
                            href={undefined}
                            onclick={() => boardManager.goToMessagePage(current_page - 1)} />
                    </PaginationItem>
                    {#each visible_pages as page}
                        <PaginationItem active={page === current_page}>
                            <PaginationLink
                                href={undefined}
                                onclick={() => boardManager.goToMessagePage(page)}>
                                {page}
                            </PaginationLink>
                        </PaginationItem>
                    {/each}
                    <PaginationItem disabled={current_page === total_pages}>
                        <PaginationLink
                            next
                            href={undefined}
                            onclick={() => boardManager.goToMessagePage(current_page + 1)} />
                    </PaginationItem>
                    <PaginationItem disabled={current_page === total_pages}>
                        <PaginationLink
                            last
                            href={undefined}
                            onclick={() => boardManager.goToMessagePage(total_pages)} />
                    </PaginationItem>
                </Pagination>
                <small class="pagination-text">
                    Pagina {current_page} di {total_pages} ({total_messages} messaggi)
                </small>
            </div>
        {/if}

        <!-- Reply form -->
        <div class="reply-section">
            {#if quoted_message}
                <div class="quote-preview">
                    <small class="quote-label">
                        Citando {quoted_message.author?.name ?? "Anonimo"}:
                    </small>
                    <button
                        class="quote-remove"
                        onclick={handleCancelQuote}
                        title="Rimuovi citazione">
                        &#10005;
                    </button>
                </div>
            {/if}
            <BoardMessageForm
                onsubmit={(html) => handleReplySubmit(html, quoted_message?.id)}
                is_loading={manager.is_loading}
                submit_label="Rispondi" />
        </div>
    {:else if !manager.is_loading}
        <div class="thread-not-found">
            <p>Thread non trovato.</p>
        </div>
    {/if}
</div>

<style>
    .thread-view {
        transition: opacity 0.2s;
    }

    .thread-view.loading {
        opacity: 0.6;
        pointer-events: none;
    }

    .thread-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 1rem;
        gap: 0.5rem;
        flex-wrap: wrap;
    }

    .thread-title {
        margin: 0;
        font-size: 1.1rem;
        display: flex;
        align-items: center;
        gap: 0.35rem;
    }

    .pin-icon {
        font-size: 0.9rem;
    }

    .thread-actions {
        display: flex;
        gap: 0.25rem;
        flex-shrink: 0;
    }

    .messages-list {
        border: 1px solid var(--bs-border-color);
        border-radius: 0.375rem;
        overflow: hidden;
    }

    .thread-pagination {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.25rem;
        margin-top: 1rem;
    }

    .pagination-text {
        color: var(--bs-secondary);
    }

    .reply-section {
        margin-top: 1rem;
        border-top: 1px solid var(--bs-border-color);
        padding-top: 1rem;
    }

    .quote-preview {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0.4rem 0.75rem;
        margin-bottom: 0.5rem;
        background-color: var(--bs-tertiary-bg);
        border-left: 3px solid var(--bs-primary);
        border-radius: 0 0.25rem 0.25rem 0;
    }

    .quote-label {
        color: var(--bs-secondary);
        font-weight: 500;
    }

    .quote-remove {
        background: none;
        border: none;
        cursor: pointer;
        color: var(--bs-secondary);
        font-size: 0.9rem;
        padding: 0.1rem 0.3rem;
    }

    .quote-remove:hover {
        color: var(--bs-danger);
    }

    .thread-not-found {
        text-align: center;
        padding: 2rem;
        color: var(--bs-secondary);
    }
</style>
