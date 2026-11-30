<script lang="ts">
    import type {
        ConversationListItem as ConversationListItemType,
        PrivateMessageType
    } from "$lib/types/private_messages";
    import { privateMessagingManager } from "$lib/managers/private_messaging_manager.svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import { characterCacheManager } from "$lib/managers/character_cache_manager.svelte";
    import { Input, Icon, Badge, Button } from "@sveltestrap/sveltestrap";
    import ConversationListItem from "./conversation_list_item.svelte";
    import "./message_context.css";
    import { onMount } from "svelte";

    interface Props {
        conversations?: ConversationListItemType[];
        is_loading?: boolean;
        is_initial_load?: boolean;
        current_type?: PrivateMessageType;
        unread_counts?: { in_game: number; off_game: number };
        is_character_approved?: boolean;
        onselect?: (conversation_id: number) => void;
        ontypechange?: (type: PrivateMessageType) => void;
        onnewmessage?: () => void;
    }

    let {
        conversations = [],
        is_loading = false,
        is_initial_load = false,
        current_type = "in_game",
        unread_counts = { in_game: 0, off_game: 0 },
        is_character_approved = true,
        onselect,
        ontypechange,
        onnewmessage
    }: Props = $props();

    let search_query = $state("");
    let filtered_conversations = $state<ConversationListItemType[]>([]);
    let search_timeout: NodeJS.Timeout | null = null;

    // Derive button color based on current type
    let write_button_color = $derived(current_type === "in_game" ? "primary" : "secondary");

    // Filter and sort conversations
    const updateFiltered = () => {
        let result = [...conversations];

        // Filter by search query
        if (search_query) {
            const query_lower = search_query.toLowerCase();
            result = result.filter(
                (c) =>
                    (c.group_name && c.group_name.toLowerCase().includes(query_lower)) ||
                    c.participants.some((p) => p.name.toLowerCase().includes(query_lower))
            );
        }

        // Always sort by date (most recent first)
        result.sort((a, b) => b.updated_at.getTime() - a.updated_at.getTime());

        filtered_conversations = result;
    };

    // Debounced search
    const handleSearch = (value: string) => {
        search_query = value;

        if (search_timeout) clearTimeout(search_timeout);

        search_timeout = setTimeout(() => {
            updateFiltered();
        }, 300);
    };

    // Handle row click
    const handleSelect = (conversation_id: number) => {
        onselect?.(conversation_id);
    };

    // Handle mark as read
    const handleMarkRead = (e: unknown, conversation_id: number) => {
        if (e instanceof Event) {
            e.stopPropagation();
        }
        privateMessagingManager.markAsRead(conversation_id);
    };

    // Handle mark as unread
    const handleMarkUnread = (e: unknown, conversation_id: number) => {
        if (e instanceof Event) {
            e.stopPropagation();
        }
        privateMessagingManager.markAsUnread(conversation_id);
    };

    // Handle delete/leave conversation
    const handleDelete = async (e: unknown, conversation_id: number) => {
        if (e instanceof Event) {
            e.stopPropagation();
        }

        const conversation = conversations.find((c) => c.id === conversation_id);
        if (!conversation) return;

        const is_group = conversation.group_name !== null;
        const confirm_message = is_group
            ? `Sei sicuro di voler lasciare il gruppo <strong>${conversation.group_name}</strong>?`
            : "Sei sicuro di voler eliminare questa conversazione?";
        const confirm_title = is_group ? "Lascia il gruppo" : "Elimina conversazione";

        try {
            await modalsManager.openModal("confirmation", "sm", {
                title: confirm_title,
                message: confirm_message,
                confirm_text: is_group ? "Lascia" : "Elimina"
            });

            await privateMessagingManager.leaveConversation(conversation_id);
        } catch {
            // User cancelled the modal or error occurred - do nothing
        }
    };

    // Handle tab click
    const handleTabClick = (type: PrivateMessageType) => {
        ontypechange?.(type);
    };

    // Handle new message
    const handleNewMessage = () => {
        onnewmessage?.();
    };

    // Initial load and character cache
    onMount(() => {
        characterCacheManager.loadAll();
        updateFiltered();
    });

    // Update when conversations change
    $effect(() => {
        updateFiltered();
    });
</script>

<div class={["conversation-list", `pm-context--${current_type}`]}>
    <!-- Tabs Header -->
    <div class="conversation-list-tabs">
        <div class="conversation-list-tabs-buttons">
            <button
                class="messaging-tab"
                class:active={current_type === "in_game"}
                class:in-game={current_type === "in_game"}
                class:tab-disabled={!is_character_approved}
                onclick={() => handleTabClick("in_game")}
                disabled={!is_character_approved}
                title={is_character_approved
                    ? "Messaggi In Gioco"
                    : "Solo personaggi approvati possono accedere ai messaggi In Gioco"}
                type="button">
                {#if !is_character_approved}
                    <Icon name="lock" class="me-2" />
                {:else}
                    <Icon name="controller" class="me-2" />
                {/if}
                In Gioco
                {#if unread_counts.in_game > 0}
                    <Badge color="warning" class="ms-2">
                        {unread_counts.in_game > 99 ? "99+" : unread_counts.in_game}
                    </Badge>
                {/if}
            </button>

            <button
                class="messaging-tab"
                class:active={current_type === "off_game"}
                class:off-game={current_type === "off_game"}
                onclick={() => handleTabClick("off_game")}
                type="button">
                <Icon name="chat-dots" class="me-2" />
                Fuori Gioco
                {#if unread_counts.off_game > 0}
                    <Badge color="warning" class="ms-2">
                        {unread_counts.off_game > 99 ? "99+" : unread_counts.off_game}
                    </Badge>
                {/if}
            </button>
        </div>

        <div class="conversation-list-tabs-actions">
            <Button
                color={write_button_color}
                size="sm"
                onclick={handleNewMessage}
                disabled={is_loading}
                title="Scrivi un nuovo messaggio">
                <Icon name="pencil" class="me-2" />
                Scrivi ({current_type === "in_game" ? "In Gioco" : "Fuori Gioco"})
            </Button>
        </div>
    </div>

    <!-- Search bar -->
    <div class="conversation-list-search-bar">
        <Input
            type="search"
            placeholder="Cerca conversazioni..."
            value={search_query}
            onchange={(e) => handleSearch((e.target as HTMLInputElement).value)}
            disabled={is_loading} />
    </div>

    <!-- List or empty state -->
    <div class="conversation-list-content">
        {#if is_loading && is_initial_load}
            <!-- Loading skeleton - only show on initial load -->
            <div class="loading-wrapper">
                {#each Array(5) as _}
                    <div class="loading-skeleton loading-skeleton-item"></div>
                {/each}
            </div>
        {:else if filtered_conversations.length === 0}
            <!-- Empty state -->
            <div class="conversation-list-empty">
                <div class="conversation-list-empty-icon">
                    <Icon name="chat-dots" />
                </div>
                <p class="empty-state-text">Nessuna conversazione</p>
                <small class="empty-state-small">
                    {search_query
                        ? "Prova a cercare qualcosa di diverso"
                        : "Inizia una nuova conversazione!"}
                </small>
            </div>
        {:else}
            <!-- Conversations list -->
            <div class="conversation-list-items">
                {#each filtered_conversations as conversation (conversation.id)}
                    <ConversationListItem
                        item={conversation}
                        type={conversation.type}
                        onclick={() => handleSelect(conversation.id)}
                        onmarkread={(e) => handleMarkRead(e, conversation.id)}
                        onmarkunread={(e) => handleMarkUnread(e, conversation.id)}
                        ondelete={(e) => handleDelete(e, conversation.id)} />
                {/each}
            </div>
        {/if}
    </div>
</div>

<style>
    .conversation-list {
        display: flex;
        flex-direction: column;
        height: 100%;
    }

    .conversation-list-tabs {
        display: flex;
        border-bottom: var(--stroke-hairline) solid var(--line);
        padding: 0.5rem 1rem 0;
        gap: 1rem;
        flex-shrink: 0;
        justify-content: end;
        align-items: center;
    }

    .conversation-list-tabs-buttons {
        display: flex;
        gap: var(--space-5);
        flex: 1;
        align-self: stretch;
    }

    /* Same treatment as the system tabs, with the rule in the conversation's context color. */
    .messaging-tab {
        position: relative;
        padding: var(--space-2) 0 var(--space-3);
        border: none;
        background: transparent;
        font-family: var(--font-ui);
        font-size: 15px;
        letter-spacing: 0.03em;
        color: var(--ink-muted);
        cursor: pointer;
    }

    .messaging-tab:hover:not(:disabled) {
        color: var(--ink);
    }

    .messaging-tab.active {
        color: var(--context-text);
    }

    .messaging-tab.active::after {
        content: "";
        position: absolute;
        left: 0;
        right: 0;
        bottom: -1px;
        height: var(--stroke-rule);
        background: var(--context-color);
    }

    .messaging-tab.active::before {
        content: "";
        position: absolute;
        left: 50%;
        bottom: -4px;
        width: 6px;
        height: 6px;
        background: var(--context-color);
        transform: translateX(-50%) rotate(45deg);
    }

    .messaging-tab:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .conversation-list-tabs-actions {
        display: flex;
        align-items: center;
    }

    .conversation-list-search-bar {
        padding: 1rem 1.5rem;
        border-bottom: var(--stroke-hairline) solid var(--line);
        flex-shrink: 0;
    }

    .conversation-list-content {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
    }

    .conversation-list-items {
        display: flex;
        flex-direction: column;
        padding-bottom: 8rem;
    }

    .conversation-list-empty {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        height: 100%;
        padding: 2rem 1.5rem;
        text-align: center;
        gap: 1rem;
    }

    .conversation-list-empty-icon {
        font-size: 3rem;
        color: var(--bs-secondary);
        opacity: 0.5;
    }

    .conversation-list-empty p {
        margin: 0;
        font-size: 1.1rem;
        font-weight: 500;
        color: var(--bs-body-color);
    }

    .conversation-list-empty small {
        color: var(--bs-secondary);
        font-size: 0.9rem;
    }

    .loading-skeleton {
        background: linear-gradient(
            90deg,
            var(--bs-gray-200) 25%,
            var(--bs-gray-300) 50%,
            var(--bs-gray-200) 75%
        );
        background-size: 200% 100%;
        animation: shimmer 2s infinite;
        border-radius: 0.25rem;
    }

    /* Loading state */
    .loading-wrapper {
        padding: 1rem;
    }

    .loading-skeleton-item {
        height: 3rem;
        margin-bottom: 0.5rem;
    }

    /* Empty state */
    .empty-state-text {
        margin: 0;
    }

    .empty-state-small {
        color: var(--bs-secondary);
    }

    .tab-disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    @keyframes shimmer {
        0% {
            background-position: 200% 0;
        }
        100% {
            background-position: -200% 0;
        }
    }
</style>
