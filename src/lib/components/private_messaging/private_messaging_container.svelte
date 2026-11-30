<script lang="ts">
    import type { PrivateMessageType, MinimalCharacter } from "$lib/types/private_messages";
    import { privateMessagingManager } from "$lib/managers/private_messaging_manager.svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import { toastsManager } from "$lib/managers/toasts_manager.svelte";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { MIN_GROUP_NAME_LENGTH, MAX_GROUP_NAME_LENGTH } from "$lib/config/private_messaging";
    import { isCharacterApproved } from "$lib/utils/character";
    import ConversationList from "./conversation_list.svelte";
    import ConversationView from "./conversation_view.svelte";
    import { onMount } from "svelte";

    interface Props {
        initial_view?: "list" | "compose";
        initial_type?: PrivateMessageType;
        preselected_recipient_ids?: number[];
    }

    const {
        initial_view = "list",
        initial_type = "in_game",
        preselected_recipient_ids = []
    }: Props = $props();

    let is_mounted = $state(false);

    // Check if character is approved (for In Gioco access)
    let logged_character = $derived(characterManager.getCharacter());
    let is_character_approved = $derived(isCharacterApproved(logged_character));

    // Force off_game if character is not approved
    let effective_initial_type = $derived(
        is_character_approved ? initial_type : "off_game"
    );

    // Derived state from manager for reactive updates
    const manager_state = $derived({
        current_view: privateMessagingManager.current_view,
        current_type: privateMessagingManager.current_type,
        conversations: privateMessagingManager.conversations,
        current_conversation: privateMessagingManager.current_conversation,
        messages: privateMessagingManager.messages,
        is_loading: privateMessagingManager.is_loading,
        is_initial_load: privateMessagingManager.is_initial_load,
        error_message: privateMessagingManager.error_message,
        search_query: privateMessagingManager.search_query,
        has_more_messages: privateMessagingManager.has_more_messages,
        unread_counts: privateMessagingManager.unread_counts,
        compose_recipient_ids: privateMessagingManager.compose_recipient_ids,
        compose_type: privateMessagingManager.compose_type,
        sse_connection: privateMessagingManager.sse_connection,
        sse_connected: privateMessagingManager.sse_connected
    });

    const is_showing_conversation = $derived(
        manager_state.current_view === "conversation" && manager_state.current_conversation
    );

    /**
     * Fetch available characters for messaging
     */
    const fetchAvailableCharacters = async (): Promise<MinimalCharacter[]> => {
        const response = await fetch("/api/characters");
        if (!response.ok) {
            throw new Error("Failed to fetch characters");
        }

        const result = await response.json();
        const all_characters = result.characters || [];
        const current_character_id = characterManager.getCharacter()?.id;

        return all_characters.filter((c: MinimalCharacter) => c.id !== current_character_id);
    };

    /**
     * Prompt user to select characters for a new conversation
     */
    const promptCharacterSelection = async (): Promise<MinimalCharacter[]> => {
        const available_characters = await fetchAvailableCharacters();

        return await modalsManager.openModal("select_characters", "md", {
            characters: available_characters,
            placeholder: "Seleziona i partecipanti..."
        });
    };

    /**
     * Prompt user to enter a group name
     */
    const promptGroupName = async (): Promise<string> => {
        return await modalsManager.openModal("text_input", "md", {
            title: "Nome Gruppo",
            label: "Inserisci il nome del gruppo",
            placeholder: "Es: Clan dei Vampiri",
            min_length: MIN_GROUP_NAME_LENGTH,
            max_length: MAX_GROUP_NAME_LENGTH
        });
    };

    /**
     * Create or find a one-to-one conversation
     */
    const handleOneToOneConversation = async (character: MinimalCharacter): Promise<void> => {
        const conversation = await privateMessagingManager.findOrCreateOneToOneConversation({
            type: manager_state.current_type,
            other_character_id: character.id,
            other_character_name: character.name
        });
        privateMessagingManager.showConversation(conversation.id);
    };

    /**
     * Create a new group conversation
     */
    const handleGroupConversation = async (
        selected_characters: MinimalCharacter[]
    ): Promise<void> => {
        const group_name = await promptGroupName();

        const conversation = await privateMessagingManager.createConversation({
            type: manager_state.current_type,
            recipient_ids: selected_characters.map((c) => c.id),
            group_name
        });
        privateMessagingManager.showConversation(conversation.id);
    };

    /**
     * Handle type tab change
     */
    const handleTypeChange = (type: PrivateMessageType): void => {
        if (type === "in_game" && !is_character_approved) {
            toastsManager.showToast(
                "Solo personaggi approvati possono accedere ai messaggi In Gioco",
                "warning",
                3000
            );
            return;
        }

        if (manager_state.current_type !== type) {
            privateMessagingManager.setCurrentType(type);
        }
    };

    /**
     * Handle conversation selection
     */
    const handleSelectConversation = (conversation_id: number): void => {
        privateMessagingManager.showConversation(conversation_id);
    };

    /**
     * Handle new message button - WhatsApp style flow
     */
    const handleNewMessage = async (): Promise<void> => {
        try {
            const selected_characters = await promptCharacterSelection();

            if (selected_characters.length === 1) {
                await handleOneToOneConversation(selected_characters[0]);
            } else if (selected_characters.length > 1) {
                await handleGroupConversation(selected_characters);
            }
        } catch (error) {
            console.log("User cancelled or error:", error);
        }
    };

    /**
     * Handle back navigation to list
     */
    const handleBack = (): void => {
        privateMessagingManager.showList();
    };

    /**
     * Load more messages with pagination
     */
    const handleLoadMoreMessages = async (): Promise<void> => {
        const conversation = privateMessagingManager.current_conversation;
        const messages = privateMessagingManager.messages;

        if (!conversation || messages.length === 0) {
            return;
        }

        const last_message_id = messages[0].id;

        try {
            const response = await fetch(
                `/api/private-messages/conversations/${conversation.id}/messages?limit=50&before_id=${last_message_id}`
            );

            if (!response.ok) {
                throw new Error("Failed to load messages");
            }

            const data = await response.json();

            if (data.data.messages?.length > 0) {
                privateMessagingManager.prependMessages(
                    data.data.messages,
                    data.data.has_more || false
                );
            }
        } catch (err) {
            console.error("Error loading more messages:", err);
            toastsManager.showToast("Errore nel caricamento", "error", 3000);
        }
    };

    /**
     * Handle preselected recipients on mount
     */
    const handlePreselectedRecipients = async (): Promise<void> => {
        if (preselected_recipient_ids.length === 0) {
            return;
        }

        try {
            if (preselected_recipient_ids.length === 1) {
                // Fetch character name for virtual conversation display
                const all_characters = await fetchAvailableCharacters();
                const target = all_characters.find(c => c.id === preselected_recipient_ids[0]);
                await handleOneToOneConversation(
                    target || { id: preselected_recipient_ids[0], name: '' }
                );
            } else {
                const group_name = await promptGroupName();

                const conversation = await privateMessagingManager.createConversation({
                    recipient_ids: preselected_recipient_ids,
                    group_name,
                    type: manager_state.current_type
                });
                privateMessagingManager.showConversation(conversation.id);
            }
        } catch (err) {
            console.error("Error handling preselected recipients:", err);
            toastsManager.showToast("Errore nell'apertura della conversazione", "error", 3000);
        }
    };

    /**
     * Initialize component on mount
     */
    onMount(() => {
        const initialize = async (): Promise<void> => {
            privateMessagingManager.setCurrentType(effective_initial_type);
            await privateMessagingManager.loadConversations();
            privateMessagingManager.showList();

            await handlePreselectedRecipients();
            await privateMessagingManager.requestNotificationPermission();

            is_mounted = true;
        };

        initialize();
    });
</script>

<div class="pm-container">
    {#if is_mounted}
        <div class="pm-content">
            {#if manager_state.current_view === "list"}
                <ConversationList
                    conversations={manager_state.conversations}
                    is_loading={manager_state.is_loading}
                    is_initial_load={manager_state.is_initial_load}
                    current_type={manager_state.current_type}
                    unread_counts={manager_state.unread_counts}
                    {is_character_approved}
                    onselect={handleSelectConversation}
                    ontypechange={handleTypeChange}
                    onnewmessage={handleNewMessage} />
            {:else if is_showing_conversation}
                <ConversationView
                    conversation={manager_state.current_conversation!}
                    messages={manager_state.messages}
                    is_loading={manager_state.is_loading}
                    has_more={manager_state.has_more_messages}
                    onback={handleBack}
                    onloadmore={handleLoadMoreMessages} />
            {/if}
        </div>

        {#if manager_state.error_message}
            <div class="pm-error">
                <small>{manager_state.error_message}</small>
            </div>
        {/if}
    {:else}
        <div class="pm-loading">
            <div class="pm-loading-content">
                <div class="spinner-border text-primary mb-3" role="status">
                    <span class="visually-hidden">Caricamento...</span>
                </div>
                <p class="pm-loading-text">Caricamento in corso...</p>
            </div>
        </div>
    {/if}
</div>

<style>
    .pm-container {
        display: flex;
        flex-direction: column;
        min-height: 60dvh;
        width: 100%;
    }

    .pm-content {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
    }

    .pm-error {
        padding: 1rem;
        background-color: var(--bs-danger-bg-subtle);
        border-top: 1px solid var(--bs-border-color);
        color: var(--bs-danger);
    }

    .pm-loading {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 100%;
    }

    .pm-loading-content {
        text-align: center;
    }

    .pm-loading-text {
        color: var(--bs-secondary);
    }

    :global(.messaging-tab) {
        padding: 0.5rem 1rem;
        cursor: pointer;
        border-bottom: 3px solid transparent;
        transition: all 0.2s;
        color: var(--bs-secondary);
        font-weight: 500;
        background: none;
        border: none;
        font-size: 1rem;
        display: flex;
        align-items: center;
    }

    :global(.messaging-tab:hover) {
        color: var(--bs-body-color);
    }

    :global(.messaging-tab.active) {
        color: var(--bs-primary);
        border-bottom-color: var(--bs-primary);
    }
</style>
