<script lang="ts">
    import type { ConversationDetails, PrivateMessage } from "$lib/types/private_messages";
    import { privateMessagingManager } from "$lib/managers/private_messaging_manager.svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import { Button, Icon } from "@sveltestrap/sveltestrap";
    import MessageBalloon from "./message_balloon.svelte";
    import "./message_context.css";
    import QuillEditor from "$components/form/quill_editor.svelte";
    import { onMount } from "svelte";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import type { PrivateCharacter, MinimalCharacter } from "$lib/types/character";
    import { toastsManager } from "$lib/managers/toasts_manager.svelte";
    import { appStateManager } from "$lib/managers/app_state_manager.svelte";
    import { MIN_GROUP_NAME_LENGTH, MAX_GROUP_NAME_LENGTH } from "$lib/config/private_messaging";

    interface Props {
        conversation: ConversationDetails;
        messages?: PrivateMessage[];
        is_loading?: boolean;
        has_more?: boolean;
        onback?: () => void;
        onloadmore?: () => void;
    }

    let {
        conversation,
        messages = [],
        is_loading = false,
        has_more = false,
        onback,
        onloadmore
    }: Props = $props();

    let editor: QuillEditor | undefined = $state(undefined);
    let reply_to_message: PrivateMessage | null = $state(null);
    let messages_container: HTMLDivElement | null = null;
    let auto_scroll = true;

    // Rich-text toolbar (same full set as the board editor)
    const TOOLBAR_OPTIONS = [
        [{ header: [1, 2, 3, false] }],
        ["bold", "italic", "underline"],
        [{ list: "ordered" }, { list: "bullet" }],
        ["blockquote", "link", "image"],
        [{ color: [] }],
        ["clean"]
    ];

    // Get current character
    let logged_character: PrivateCharacter | null = $derived(characterManager.getCharacter());

    let button_color = $derived(conversation.type === "in_game" ? "primary" : "secondary");

    // Check if current user is creator
    const is_creator = $derived.by(() => {
        const current_id = logged_character?.id;
        return current_id === conversation.created_by.id;
    });

    // Check if conversation is group
    const is_group = $derived(conversation.participants.length > 2);

    // Show add participants button
    const show_add_button = $derived(is_creator && is_group);

    // Format participants display
    const formatParticipants = (): string => {
        return conversation.participants.map((p) => p.name).join(", ");
    };

    // Display name: group name or other participant name for 1:1
    const display_name = $derived.by(() => {
        if (conversation.group_name) {
            return conversation.group_name;
        } else {
            const current_id = logged_character?.id;
            const other = conversation.participants.find((p) => p.id !== current_id);
            return other?.name || "Conversazione";
        }
    });

    // Send message
    const handleSend = async () => {
        if (!editor) return;

        const msg = editor.getEditorHtml();
        if (!msg) return;

        const reply_id = reply_to_message?.id;
        editor.clear();
        reply_to_message = null;

        await privateMessagingManager.sendMessage(msg, reply_id);
    };

    // Handle reply
    const handleReply = (message: PrivateMessage) => {
        reply_to_message = message;
    };

    // Handle report
    const handleReport = (message: PrivateMessage) => {
        // Report message is handled via modals manager
        // This would need to be updated once report_message modal is properly integrated
        console.log("Report message:", message);
    };

    // Auto-scroll to bottom when messages change
    const scrollToBottom = () => {
        if (messages_container && auto_scroll) {
            setTimeout(() => {
                if (messages_container) {
                    messages_container.scrollTop = messages_container.scrollHeight;
                }
            }, 0);
        }
    };

    // Detect if user scrolled up
    const handleScroll = () => {
        if (!messages_container) return;

        const is_at_bottom =
            messages_container.scrollHeight -
                messages_container.scrollTop -
                messages_container.clientHeight <
            100;
        auto_scroll = is_at_bottom;

        // Load more if scrolled to top
        if (has_more && messages_container.scrollTop < 200 && !is_loading && messages.length > 0) {
            onloadmore?.();
        }
    };

    // Handle keyboard submit (Ctrl+Enter or Cmd+Enter)
    const handleKeydown = (e: KeyboardEvent) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            handleSend();
        }
    };

    // Handle add participants
    const handleAddParticipants = async () => {
        try {
            // Fetch all available characters from the minimal endpoint (returns a full array)
            const response = await fetch("/api/characters/minimal");
            if (!response.ok) {
                throw new Error("Failed to fetch characters");
            }

            const all_characters: MinimalCharacter[] = await response.json();

            // Filter out self and existing participants
            const current_id = logged_character?.id;
            const participant_ids = new Set(conversation.participants.map((p) => p.id));

            const available_characters = all_characters.filter(
                (c) => c.id !== current_id && !participant_ids.has(c.id)
            );

            if (available_characters.length === 0) {
                appStateManager.message = {
                    type: "info",
                    text: "Nessun personaggio disponibile da aggiungere."
                };
                return;
            }

            // Open select characters modal
            const selected: MinimalCharacter[] = await modalsManager.openModal(
                "select_characters",
                "md",
                {
                    characters: available_characters,
                    placeholder: "Seleziona personaggi da aggiungere..."
                }
            );

            if (selected.length === 0) {
                return;
            }

            // Call manager method
            const selected_ids = selected.map((c) => c.id);
            await privateMessagingManager.addParticipantsToConversation(
                conversation.id,
                selected_ids
            );
        } catch (err) {
            if ((err as Error).message !== "Modal cancelled") {
                console.error("Error adding participants:", err);
            }
        }
    };

    /** Open modal to rename the group conversation */
    const handleRenameConversation = async () => {
        try {
            const new_name: string = await modalsManager.openModal("text_input", "md", {
                title: "Rinomina Conversazione",
                label: "Inserisci il nuovo nome del gruppo",
                placeholder: "Es: Clan dei Vampiri",
                min_length: MIN_GROUP_NAME_LENGTH,
                max_length: MAX_GROUP_NAME_LENGTH,
                initial_value: conversation.group_name ?? ""
            });

            await privateMessagingManager.renameConversation(conversation.id, new_name);
        } catch (err) {
            if ((err as Error).message !== "Modal cancelled") {
                console.error("Error renaming conversation:", err);
            }
        }
    };

    onMount(() => {
        scrollToBottom();
    });

    $effect(() => {
        if (messages.length > 0) {
            scrollToBottom();
        }
    });
</script>

<div class={["conversation-view", `pm-context--${conversation.type}`]}>
    <!-- Header -->
    <div class="conversation-header">
        <button class="btn btn-icon conversation-header-back" onclick={onback} title="Indietro" aria-label="Indietro" type="button">
            <Icon name="arrow-left" />
        </button>

        <div class="conversation-header-info">
            <h2 class="conversation-subject">
                {#if conversation.type === "in_game"}
                    <Icon name="controller" class="me-2" />
                {:else}
                    <Icon name="chat-dots" class="me-2" />
                {/if}
                {display_name}
                {#if is_creator && is_group}
                    <button
                        class="rename-button"
                        onclick={handleRenameConversation}
                        title="Rinomina conversazione"
                        type="button">
                        <Icon name="pencil" />
                    </button>
                {/if}
            </h2>
            <p class="conversation-participants">
                {formatParticipants()}
            </p>
        </div>

        {#if show_add_button}
            <button
                class="btn btn-icon conversation-header-action"
                onclick={handleAddParticipants}
                title="Aggiungi partecipanti"
                type="button"
                disabled={is_loading}>
                <Icon name="person-plus" />
            </button>
        {/if}
    </div>

    <!-- Messages area -->
    <div
        class="messages-area"
        bind:this={messages_container}
        onscroll={handleScroll}>
        {#if is_loading && messages.length === 0}
            <!-- Loading skeleton -->
            <div class="loading-skeleton-wrapper">
                {#each Array(3) as _}
                    <div class="loading-skeleton"></div>
                {/each}
            </div>
        {:else if messages.length === 0}
            <!-- Empty state -->
            <div class="messages-area-empty">
                <Icon name="chat-dots" />
                <p>Nessun messaggio ancora</p>
                <small class="messages-area-empty-hint">Inizia la conversazione!</small>
            </div>
        {:else}
            <!-- Load more button -->
            {#if has_more}
                <div class="messages-load-more">
                    <button
                        class="messages-load-more-button"
                        onclick={onloadmore}
                        disabled={is_loading}
                        type="button">
                        {is_loading ? "Caricamento..." : "Carica messaggi precedenti"}
                    </button>
                </div>
            {/if}

            <!-- Messages -->
            {#if logged_character !== null}
                {#each messages as message (message.id)}
                    <MessageBalloon
                        {message}
                        is_own={message.sender.id === logged_character.id}
                        conversation_type={conversation.type}
                        onreply={() => handleReply(message)}
                        onreport={() => handleReport(message)} />
                {/each}
            {/if}
        {/if}
    </div>

    <!-- Reply form -->
    <div class="reply-form">
        <!-- Reply indicator -->
        {#if reply_to_message}
            <div class="reply-indicator">
                <Icon name="reply" />
                <span>
                    Rispondi a <strong>{reply_to_message.sender.name}</strong>
                </span>
                <button
                    class="reply-indicator-close"
                    onclick={() => (reply_to_message = null)}
                    title="Annulla risposta"
                    type="button">
                    <Icon name="x" />
                </button>
            </div>
        {/if}

        <!-- Form -->
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <form
            class="reply-form-controls"
            onkeydown={handleKeydown}
            onsubmit={(e: SubmitEvent) => {
                e.preventDefault();
                handleSend();
            }}>
            <div class="reply-form-editor">
                <QuillEditor
                    bind:this={editor}
                    toolbar={TOOLBAR_OPTIONS}
                    min_height="80px"
                    placeholder="Scrivi un messaggio..." />
            </div>

            <Button
                class="reply-form-button"
                color={button_color}
                onclick={handleSend}
                disabled={is_loading || !editor?.getIsReady()}
                title="Invia (Ctrl+Enter)"
                type="button">
                <Icon name="send" />
            </Button>
        </form>
    </div>
</div>

<style>
    .conversation-view {
        display: flex;
        flex-direction: column;
        height: 100%;
        width: 100%;
    }

    .conversation-header {
        display: flex;
        align-items: center;
        gap: 1rem;
        padding: 0 0 var(--space-4);
        border-bottom: var(--stroke-hairline) solid var(--line);
        flex-shrink: 0;
    }

    .conversation-header-back,
    .conversation-header-action {
        flex-shrink: 0;
    }

    .conversation-header-info {
        flex: 1;
        min-width: 0;
    }

    .conversation-subject {
        font-size: 1.125rem;
        font-weight: 600;
        margin: 0;
        word-break: break-word;
        font-family: var(--font-ui);
        color: var(--context-text);
        display: flex;
        align-items: center;
    }

    .rename-button {
        padding: 0.125rem 0.25rem;
        background: none;
        border: none;
        cursor: pointer;
        color: var(--bs-secondary);
        font-size: 0.75rem;
        opacity: 0;
        transition: opacity 0.2s;
        margin-left: 0.5rem;
        flex-shrink: 0;
        display: flex;
        align-items: center;
    }

    .conversation-subject:hover .rename-button {
        opacity: 1;
    }

    .rename-button:hover {
        color: var(--bs-body-color);
    }

    .conversation-participants {
        font-size: 0.875rem;
        color: var(--bs-secondary);
        margin: 0.25rem 0 0 0;
        word-break: break-word;
    }

    .messages-area {
        flex: 1;
        min-height: 0;
        max-height: 42dvh;
        overflow-y: auto;
        padding: 1rem;
        margin-block: var(--space-4);
        display: flex;
        flex-direction: column;
        gap: 1rem;
        background-color: var(--ground-deep);
        border: var(--stroke-hairline) solid var(--line);
        border-radius: var(--radius-md);
        box-shadow: var(--shadow-inset);
    }

    .messages-area-empty {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        height: 100%;
        color: var(--ink-muted);
        text-align: center;
    }

    .messages-area-empty-hint {
        color: var(--ink-muted);
    }

    .loading-skeleton-wrapper {
        display: flex;
        flex-direction: column;
        gap: 1rem;
    }

    .loading-skeleton {
        height: 3rem;
        background: linear-gradient(
            90deg,
            var(--surface) 25%,
            var(--surface-raised) 50%,
            var(--surface) 75%
        );
        background-size: 200% 100%;
        animation: loading 1.5s infinite;
        border-radius: 0.25rem;
    }

    @keyframes loading {
        0% {
            background-position: 200% 0;
        }
        100% {
            background-position: -200% 0;
        }
    }

    .messages-load-more {
        display: flex;
        justify-content: center;
        padding: 0.5rem 0;
    }

    .messages-load-more-button {
        padding: 0.5rem 1rem;
        background: none;
        border: 1px solid var(--bs-border-color);
        border-radius: 0.25rem;
        color: var(--bs-secondary);
        font-size: 0.875rem;
        cursor: pointer;
        transition: all 0.2s;
    }

    .messages-load-more-button:hover:not(:disabled) {
        background-color: var(--bs-secondary-bg);
        color: var(--bs-body-color);
    }

    .messages-load-more-button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .reply-form {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        flex-shrink: 0;
    }

    .reply-indicator {
        padding: 0.75rem 1rem;
        background-color: var(--context-tint);
        border: var(--stroke-hairline) solid var(--context-color);
        border-radius: var(--radius-sm);
        color: var(--context-text);
        font-size: 0.875rem;
        display: flex;
        align-items: center;
        gap: 0.5rem;
    }

    .reply-indicator-close {
        margin-left: auto;
        padding: 0;
        background: none;
        border: none;
        color: inherit;
        cursor: pointer;
        transition: opacity 0.2s;
        display: flex;
        align-items: center;
    }

    .reply-indicator-close:hover {
        opacity: 0.7;
    }

    .reply-form-controls {
        display: flex;
        gap: 0.5rem;
        align-items: flex-end;
    }

    .reply-form-editor {
        --editor-font: var(--font-reading);
        --editor-font-weight: 400;
        flex: 1;
        min-width: 0;
        border: var(--stroke-hairline) solid var(--line-strong);
        border-radius: var(--radius-md);
        overflow: hidden;
    }

    .reply-form-editor:focus-within {
        border-color: var(--context-color);
    }

    .reply-form-editor :global(.ql-toolbar) {
        background-color: var(--surface-raised);
    }
</style>
