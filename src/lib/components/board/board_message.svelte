<script lang="ts">
    import { Button, Icon } from "@sveltestrap/sveltestrap";
    import type { BoardMessageResponse } from "$lib/types/board";
    import { BOARD_MESSAGE_STATUS } from "$lib/types/board";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { externalLinks } from "$lib/utils/html";
    import Tooltip from "$components/ui/tooltip.svelte";

    interface Props {
        message: BoardMessageResponse;
        is_moderator: boolean;
        edit_time_limit_seconds: number;
        onquote?: (message: BoardMessageResponse) => void;
        onedit?: (message: BoardMessageResponse) => void;
        ondelete?: (message: BoardMessageResponse) => void;
        onreport?: (message: BoardMessageResponse) => void;
    }

    const {
        message,
        is_moderator,
        edit_time_limit_seconds,
        onquote,
        onedit,
        ondelete,
        onreport
    }: Props = $props();

    const current_character = $derived(characterManager.getCharacter());
    const is_deleted = $derived(message.status === BOARD_MESSAGE_STATUS.DELETED);
    const is_edited = $derived(message.status === BOARD_MESSAGE_STATUS.EDITED);
    const is_own_message = $derived(
        current_character && message.author ? current_character.id === message.author.id : false
    );

    /** Check if the message is still within the edit time window */
    const is_within_time_limit = $derived.by(() => {
        if (!message.created_at) return false;
        const now = Date.now();
        const created = new Date(message.created_at).getTime();
        const limit_ms = edit_time_limit_seconds * 1000;
        return now - created < limit_ms;
    });

    /** Whether the current user can edit this message */
    const can_modify = $derived(is_moderator || (is_own_message && is_within_time_limit));

    /** Format date for display */
    const formatMessageDate = (date: Date): string => {
        const d = new Date(date);
        return d.toLocaleDateString("it-IT", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    };
</script>

<article
    class="board-message"
    class:deleted={is_deleted}
    class:first-message={message.is_first_message}>
    {#if is_deleted}
        <div class="message-deleted">
            <em>[Messaggio eliminato]</em>
        </div>
    {:else}
        <!-- Author info -->
        <div class="message-header">
            <div class="message-author">
                {#if message.author?.profile_thumbnail}
                    <img
                        class="author-avatar"
                        src={message.author.profile_thumbnail}
                        alt={message.author.name} />
                {:else}
                    <div class="author-avatar-placeholder">
                        {message.author?.name?.charAt(0)?.toUpperCase() ?? "?"}
                    </div>
                {/if}
                <div class="author-info">
                    <span class="author-name">
                        {message.author?.name ?? "Anonimo"}
                        {#if message.is_author_moderator}
                            <span class="moderator-badge">MOD</span>
                        {/if}
                    </span>
                    <small class="message-date">
                        {formatMessageDate(message.created_at)}
                        {#if is_edited}
                            <span class="edited-indicator">(modificato)</span>
                        {/if}
                    </small>
                </div>
            </div>

            <!-- Actions -->
            <div class="message-actions">
                {#if onquote}
                    <Button
                        id="msg-quote-{message.id}"
                        size="sm"
                        class="btn-icon"
                        color="light"
                        onclick={() => onquote(message)}>
                        <Icon name="quote" />
                    </Button>
                    <Tooltip target="msg-quote-{message.id}" placement="top" content="Cita" />
                {/if}
                {#if can_modify && onedit}
                    <Button
                        id="msg-edit-{message.id}"
                        size="sm"
                        class="btn-icon"
                        color="light"
                        onclick={() => onedit(message)}>
                        <Icon name="pencil-fill" />
                    </Button>
                    <Tooltip target="msg-edit-{message.id}" placement="top" content="Modifica" />
                {/if}
                {#if can_modify && ondelete}
                    <Button
                        id="msg-del-{message.id}"
                        size="sm"
                        class="btn-icon"
                        color="light"
                        onclick={() => ondelete(message)}>
                        <Icon name="trash-fill" />
                    </Button>
                    <Tooltip target="msg-del-{message.id}" placement="top" content="Elimina" />
                {/if}
                {#if !is_own_message && onreport}
                    <Button
                        id="msg-report-{message.id}"
                        size="sm"
                        class="btn-icon"
                        color="light"
                        onclick={() => onreport(message)}>
                        <Icon name="flag-fill" />
                    </Button>
                    <Tooltip target="msg-report-{message.id}" placement="top" content="Segnala" />
                {/if}
            </div>
        </div>

        <!-- Quoted message -->
        {#if message.quoted_message}
            <div class="quoted-message">
                <small class="quoted-author">
                    {message.quoted_message.author?.name ?? "Anonimo"} ha scritto:
                </small>
                <div class="quoted-content" {@attach externalLinks}>
                    {@html message.quoted_message.message_html}
                </div>
            </div>
        {/if}

        <!-- Message content -->
        <div class="message-content" {@attach externalLinks}>
            {@html message.message_html}
        </div>
    {/if}
</article>

<style>
    .board-message {
        padding: 0.75rem 1rem;
        font-family: var(--font-reading);
        font-weight: 400;
        border-bottom: 1px solid var(--bs-border-color);
    }

    .board-message:last-child {
        border-bottom: none;
    }

    .board-message.first-message {
        background-color: var(--surface-raised);
    }

    .board-message.deleted {
        padding: 0.5rem 1rem;
    }

    .message-deleted {
        color: var(--bs-secondary);
        font-size: 0.9rem;
    }

    .message-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 0.5rem;
    }

    .message-author {
        display: flex;
        align-items: center;
        gap: 0.5rem;
    }

    .author-avatar {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        object-fit: cover;
        flex-shrink: 0;
    }

    .author-avatar-placeholder {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        background-color: var(--bs-secondary-bg);
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 600;
        color: var(--bs-secondary);
        flex-shrink: 0;
    }

    .author-info {
        display: flex;
        flex-direction: column;
    }

    .author-name {
        font-weight: 600;
        font-size: 0.9rem;
        display: flex;
        align-items: center;
        gap: 0.35rem;
    }

    .moderator-badge {
        font-size: 0.65rem;
        padding: 0.1rem 0.3rem;
        background-color: var(--info-tint);
        color: var(--info);
        border-radius: 0.2rem;
        font-weight: 700;
    }

    .message-date {
        color: var(--bs-secondary);
        font-size: 0.8rem;
    }

    .edited-indicator {
        font-style: italic;
    }

    .message-actions {
        display: flex;
        gap: 0.2rem;
        opacity: 0;
        transition: opacity 0.15s;
    }

    .board-message:hover .message-actions {
        opacity: 1;
    }

    .quoted-message {
        border-left: 3px solid var(--bs-border-color);
        padding: 0.4rem 0.75rem;
        margin-bottom: 0.5rem;
        background-color: var(--bs-tertiary-bg);
        border-radius: 0 0.25rem 0.25rem 0;
        font-size: 0.85rem;
    }

    .quoted-author {
        color: var(--bs-secondary);
        font-weight: 500;
        display: block;
        margin-bottom: 0.15rem;
    }

    .quoted-content {
        color: var(--bs-body-color);
        max-height: 100px;
        overflow: hidden;
    }

    .message-content {
        font-size: 0.95rem;
        line-height: 1.6;
        word-break: break-word;
    }

    .message-content :global(img) {
        max-width: 100%;
        height: auto;
        border-radius: 0.25rem;
    }

    .message-content :global(blockquote) {
        border-left: 3px solid var(--bs-border-color);
        padding-left: 0.75rem;
        margin: 0.5rem 0;
        color: var(--bs-secondary);
    }

    .message-content :global(a) {
        color: var(--bs-primary);
        text-decoration: underline;
    }
</style>
