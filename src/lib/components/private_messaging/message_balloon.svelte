<script lang="ts">
    import type { PrivateMessage, PrivateMessageType } from "$lib/types/private_messages";
    import { Icon } from "@sveltestrap/sveltestrap";
    import { characterCacheManager } from "$lib/managers/character_cache_manager.svelte";
    import { externalLinks, htmlToPlainText } from "$lib/utils/html";
    import ConversationAvatar from "./conversation_avatar.svelte";
    import "./message_context.css";

    interface Props {
        message: PrivateMessage;
        is_own: boolean;
        conversation_type?: PrivateMessageType;
        onreply?: (message: PrivateMessage) => void;
        onreport?: (message: PrivateMessage) => void;
    }

    const { message, is_own, conversation_type = "in_game", onreply, onreport }: Props = $props();

    // Get full character data from cache for avatar
    const sender_character = $derived(characterCacheManager.getCharacter(message.sender.id));

    // Format time
    const formatTime = (date: Date): string => {
        return new Intl.DateTimeFormat("it-IT", { dateStyle: "short", timeStyle: "short" }).format(
            new Date(date)
        );
    };

    // Truncate plain text for the reply preview (the stored message is HTML)
    const truncate = (text: string, length: number): string => {
        const plain = htmlToPlainText(text);
        return plain.length > length ? plain.substring(0, length) + "..." : plain;
    };
</script>

<!-- Check if system message -->
{#if message.sender.id === 0}
    <div class="system-message">
        <Icon name="info-circle" />
        <span>{message.message}</span>
    </div>
{:else}
    <div class="message-balloon-container" class:own={is_own} class:other={!is_own}>
        <!-- Avatar (only for other users, on the left) -->
        {#if !is_own}
            <div class="message-avatar">
                <ConversationAvatar character={sender_character} size={32} />
            </div>
        {/if}

        <div
            class={["message-balloon", `pm-context--${conversation_type}`]}
            class:own={is_own}
            class:other={!is_own}>
        {#if !is_own}
            <div class="sender-name">
                {message.sender.name}
            </div>
        {:else}
            <div class="sender-name own-sender">
                {message.sender.name}
            </div>
        {/if}

        <div class="message-wrapper">
            {#if message.reply_to}
                <div class="reply-preview">
                    <Icon name="reply-all" />
                    <span>
                        <strong>{message.reply_to.sender_name}</strong>
                        : {truncate(message.reply_to.message, 60)}
                    </span>
                </div>
            {/if}

            <div class="content" {@attach externalLinks}>
                {@html message.message}
            </div>
        </div>

        <div class="footer">
            <span class="timestamp">
                {formatTime(message.created_at)}
            </span>

            {#if !is_own && (onreply || onreport)}
                <div class="actions">
                    {#if onreply}
                        <button
                            class="action-btn"
                            onclick={() => onreply?.(message)}
                            title="Rispondi">
                            <Icon name="reply" />
                        </button>
                    {/if}

                    {#if onreport}
                        <button
                            class="action-btn"
                            onclick={() => onreport?.(message)}
                            title="Segnala">
                            <Icon name="flag" />
                        </button>
                    {/if}
                </div>
            {/if}
        </div>
    </div>

    <!-- Avatar (for own messages, on the right) -->
    {#if is_own}
        <div class="message-avatar">
            <ConversationAvatar character={sender_character} size={32} />
        </div>
    {/if}
    </div>
{/if}

<style>
    .message-balloon-container {
        display: flex;
        gap: 0.5rem;
        align-items: flex-end;
        animation: slideIn 0.2s ease-out;
    }

    .message-balloon-container {
        flex-direction: row;
    }

    .message-avatar {
        flex-shrink: 0;
        align-self: flex-start;
    }

    .message-balloon {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-width: 0;
    }

    .message-balloon.own {
        align-items: flex-end;
    }

    .message-balloon.other {
        align-items: flex-start;
    }

    .message-wrapper {
        display: flex;
        flex-direction: column;
        width: fit-content;
        max-width: 70%;
    }

    .message-balloon.own .message-wrapper {
        align-self: flex-end;
    }

    .message-balloon.other .message-wrapper {
        align-self: flex-start;
    }

    @keyframes slideIn {
        from {
            opacity: 0;
            transform: translateY(10px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    .sender-name {
        font-size: 0.875rem;
        font-weight: 600;
        margin-bottom: 0.25rem;
        color: var(--bs-body-color);
    }

    .reply-preview {
        display: flex;
        gap: 0.5rem;
        align-items: center;
        font-size: 0.75rem;
        margin-bottom: 0.5rem;
        padding: 0.5rem;
        background-color: var(--ground-deep);
        border: var(--stroke-hairline) solid var(--context-color);
        border-radius: var(--radius-sm);
        color: var(--ink-muted);
        max-width: 300px;
    }

    .reply-preview span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .content {
        padding: 0.75rem 1rem;
        font-family: var(--font-reading);
        font-weight: 400;
        background-color: var(--context-color);
        color: var(--context-on);
        border-radius: var(--radius-md);
        word-break: break-word;
        max-width: 100%;
        line-height: 1.4;
    }

    .message-balloon.other .content {
        background-color: var(--surface-raised);
        color: var(--ink);
    }

    .content :global(p) {
        margin: 0;
    }

    /* Links on the context fill take the text color, or gold-light would vanish on gold. */
    .message-balloon.own .content :global(a) {
        color: var(--context-on);
        text-decoration: underline;
    }

    .content :global(img) {
        max-width: 100%;
        height: auto;
        border-radius: 0.25rem;
    }

    .content :global(blockquote) {
        border-left: 3px solid currentColor;
        padding-left: 0.75rem;
        margin: 0.5rem 0;
        opacity: 0.85;
    }

    .content :global(a) {
        color: inherit;
        text-decoration: underline;
    }

    .content :global(ul),
    .content :global(ol) {
        margin: 0.25rem 0;
        padding-left: 1.5rem;
    }

    .footer {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin-top: 0.25rem;
        font-size: 0.75rem;
        color: var(--bs-secondary);
    }

    .timestamp {
        flex: 0 0 auto;
    }

    .actions {
        display: flex;
        gap: 0.25rem;
        margin-left: auto;
        opacity: 0;
        transition: opacity 0.2s;
    }

    .message-balloon:hover .actions {
        opacity: 1;
    }

    .action-btn {
        background: none;
        border: none;
        padding: 0.25rem;
        cursor: pointer;
        color: var(--bs-secondary);
        transition: color 0.2s;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .action-btn:hover {
        color: var(--context-text);
    }

    .system-message {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        padding: 0.5rem 1rem;
        margin: 0.5rem 0;
        background-color: var(--bs-secondary-bg);
        border-radius: 0.25rem;
        font-size: 0.875rem;
        color: var(--bs-secondary);
        font-style: italic;
        text-align: center;
        width: 100%;
    }
</style>
