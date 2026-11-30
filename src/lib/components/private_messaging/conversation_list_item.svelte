<script lang="ts">
    import type { ConversationListItem, PrivateMessageType } from "$lib/types/private_messages";
    import { formatParticipantsList, formatLastMessagePreview } from "$lib/utils/strings";
    import ConversationAvatarCollage from "./conversation_avatar_collage.svelte";
    import "./message_context.css";
    import {
        Dropdown,
        DropdownToggle,
        DropdownMenu,
        DropdownItem,
        Icon
    } from "@sveltestrap/sveltestrap";

    interface Props {
        item: ConversationListItem;
        is_selected?: boolean;
        type?: PrivateMessageType;
        onclick?: () => void;
        onmarkread?: (e: Event) => void;
        onmarkunread?: (e: Event) => void;
        ondelete?: (e: Event) => void;
    }

    const {
        item,
        is_selected = false,
        type = "in_game",
        onclick,
        onmarkread,
        onmarkunread,
        ondelete
    }: Props = $props();

    // Determine if unread
    const is_unread = $derived(item.unread_count > 0);

    // Determine if is a group or 1:1 conversation
    const is_group = $derived(item.group_name !== null);

    // Get participant IDs and names for avatar collage
    const participant_ids = $derived(item.participants.map((p) => p.id));
    const participant_names = $derived(
        Object.fromEntries(item.participants.map((p) => [p.id, p.name]))
    );

    // Format participants display
    const participants_display = $derived(formatParticipantsList(item.participants, 50));

    // Display name: group name or participant name for 1:1 chats
    const display_name = $derived.by(() => {
        if (item.group_name) {
            return item.group_name;
        } else {
            return item.participants[0]?.name || "Conversazione";
        }
    });

    // Format last message preview
    const last_message_preview = $derived.by(() => {
        if (item.last_message_text.trim() === "") {
            return "Nessun messaggio";
        }

        // Extract sender name from last_message_text if in format "Name: message"
        const match = item.last_message_text.match(/^([^:]+):\s*(.*)$/);
        if (match) {
            return formatLastMessagePreview(match[1], match[2], 50);
        }
        // Fallback: use first participant's name
        const sender_name = item.last_message_sender || "Sconosciuto";
        return formatLastMessagePreview(sender_name, item.last_message_text, 50);
    });

    // Format date/time
    const formatDateTime = (date: Date): string => {
        const d = new Date(date);
        const today = new Date();
        const is_today = d.toDateString() === today.toDateString();

        if (is_today) {
            return new Intl.DateTimeFormat("it-IT", { timeStyle: "short" }).format(d);
        }

        return new Intl.DateTimeFormat("it-IT", { dateStyle: "short" }).format(d);
    };

    // Format time for display
    const time_display = $derived(formatDateTime(item.last_message_at || item.updated_at));

    // Handle click on card
    const handleCardClick = () => {
        onclick?.();
    };

    // Handle mark as read
    const handleMarkRead = (e: Event) => {
        e.stopPropagation();
        onmarkread?.(e);
    };

    // Handle mark as unread
    const handleMarkUnread = (e: Event) => {
        e.stopPropagation();
        onmarkunread?.(e);
    };

    // Handle delete
    const handleDelete = (e: Event) => {
        e.stopPropagation();
        ondelete?.(e);
    };
</script>

<div
    class={["conversation-card", `pm-context--${type}`]}
    class:unread={is_unread}
    class:selected={is_selected}
    onclick={handleCardClick}
    role="button"
    tabindex="0"
    onkeydown={(e) => e.key === "Enter" && handleCardClick()}>
    <!-- Avatar Section -->
    <div class="avatar-section">
        <ConversationAvatarCollage {participant_ids} {participant_names} unread_count={item.unread_count} {type} />
    </div>

    <!-- Info Section -->
    <div class="info-section">
        <!-- Conversation Name -->
        <div class="conversation-subject">
            {display_name}
        </div>

        <!-- Participants -->
        <div class="conversation-participants">
            {participants_display}
        </div>

        <!-- Last Message Preview -->
        <div class="conversation-last-message">
            {last_message_preview}
        </div>
    </div>

    <!-- Meta Section -->
    <div class="meta-section">
        <!-- Time -->
        <div class="conversation-time">
            {time_display}
        </div>

        <!-- Dropdown Menu -->
        <div onclick={(e) => e.stopPropagation()} role="none">
            <Dropdown direction="up">
                <DropdownToggle color="link" size="sm" class="dropdown-toggle-no-caret">
                    <Icon name="three-dots-vertical" />
                </DropdownToggle>
                <DropdownMenu end>
                    {#if is_unread && onmarkread}
                        <DropdownItem onclick={handleMarkRead}>
                            <Icon name="envelope" class="me-2" />
                            Segna come letto
                        </DropdownItem>
                    {/if}

                    {#if !is_unread && onmarkunread}
                        <DropdownItem onclick={handleMarkUnread}>
                            <Icon name="envelope-open" class="me-2" />
                            Segna come non letto
                        </DropdownItem>
                    {/if}

                    {#if ondelete}
                        <DropdownItem divider />
                        <DropdownItem onclick={handleDelete} class="text-danger">
                            {#if is_group}
                                <Icon name="box-arrow-left" class="me-2" />
                                Lascia il gruppo
                            {:else}
                                <Icon name="trash" class="me-2" />
                                Elimina conversazione
                            {/if}
                        </DropdownItem>
                    {/if}
                </DropdownMenu>
            </Dropdown>
        </div>
    </div>
</div>

<style>
    .conversation-card {
        display: flex;
        align-items: center;
        gap: 1rem;
        padding: 0.75rem 1rem;
        border-bottom: 1px solid var(--bs-border-color);
        cursor: pointer;
        transition: background-color 150ms;
    }

    .conversation-card:hover {
        background-color: var(--surface-raised);
    }

    .conversation-card.unread {
        background-color: var(--context-tint);
    }

    .conversation-card.selected {
        background-color: var(--context-tint);
        box-shadow: inset 0 0 0 var(--stroke-hairline) var(--context-color);
    }

    .avatar-section {
        flex-shrink: 0;
    }

    .info-section {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
    }

    .meta-section {
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 0.5rem;
    }

    .conversation-subject {
        font-size: 1rem;
        font-weight: 400;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .conversation-card.unread .conversation-subject {
        font-weight: 600;
    }

    .conversation-participants {
        font-size: 0.75rem;
        color: var(--bs-secondary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .conversation-card.unread .conversation-participants {
        font-weight: 600;
        color: var(--bs-body-color);
    }

    .conversation-last-message {
        font-size: 0.875rem;
        color: var(--bs-secondary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .conversation-time {
        font-size: 0.75rem;
        color: var(--bs-secondary);
        white-space: nowrap;
    }

    :global(.dropdown-toggle-no-caret::after) {
        display: none;
    }

    :global(.conversation-card .dropdown-toggle) {
        padding: 0.25rem;
        color: var(--bs-secondary);
    }

    :global(.conversation-card .dropdown-toggle:hover) {
        color: var(--bs-body-color);
    }

    /* Responsive */
    @media (max-width: 768px) {
        .conversation-card {
            padding: 0.5rem 0.75rem;
            gap: 0.75rem;
        }

        .conversation-participants {
            display: none;
        }

        .conversation-subject {
            font-size: 0.95rem;
        }

        .conversation-last-message {
            font-size: 0.8rem;
        }
    }
</style>
