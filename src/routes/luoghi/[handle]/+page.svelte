<script lang="ts">
    import { onMount } from "svelte";
    import { goto } from "$app/navigation";
    import ChatRoom from "$components/chat/chat_room.svelte";
    import type { PageData } from "./$types";
    import type { ChatMessage, PaginatedMessagesResponse } from "$lib/types/chat";
    import { chatSSEManager } from "$lib/components/chat/chat_sse_manager.svelte";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import { isCharacterApproved } from "$lib/utils/character";
    import {
        SHOW_DISCONNECT_CONFIRMATION_FOR_PLAYERS,
        PLAYER_DISCONNECT_MODAL_TIMEOUT_SECONDS
    } from "$lib/config/chat_client";
    import { ERROR_MESSAGES } from "$config/messages";

    interface Props {
        data: PageData;
    }

    const { data }: Props = $props();

    // Local state for pagination (initialized from page data, then managed locally)
    // svelte-ignore state_referenced_locally
    let messages = $state<ChatMessage[]>([...data.messages]);
    // svelte-ignore state_referenced_locally
    let has_more = $state(data.has_more_messages);
    let is_loading = $state(false);

    // Control whether to show chat or loading screen
    let should_show_chat = $state(false);

    onMount(async () => {
        const logged_character = characterManager.getCharacter();
        if (!logged_character) {
            goto("/");
            return;
        }

        // Check character approval status
        if (!isCharacterApproved(logged_character)) {
            try {
                await modalsManager.openModal("confirmation", "sm", {
                    title: "Personaggio non approvato",
                    message: ERROR_MESSAGES.ERROR_CHAT_CHARACTER_NOT_APPROVED,
                    confirm_text: "Ho capito",
                    cancel_text: "Chiudi"
                });
            } finally {
                goto("/");
            }

            return;
        }

        // For players, check if they need confirmation before entering
        if (logged_character.role === "player" && SHOW_DISCONNECT_CONFIRMATION_FOR_PLAYERS) {
            // Check if player has active presence in a different location
            const response = await fetch(
                `/api/chat/check-presence?character_id=${logged_character.id}&current_location_id=${data.location.id}`
            );

            if (response.ok) {
                const result = await response.json();

                // Only show modal if player is active in a DIFFERENT location
                if (result.has_active_presence_elsewhere) {
                    const location_name = result.other_location_name || "un'altra chat";

                    try {
                        await modalsManager.openModal("confirmation", "md", {
                            title: "Conferma Connessione",
                            message: `Sei già presente in <b>${location_name}</b>. Se entri qui, verrai disconnesso da là.<br/><br/>Vuoi continuare?`,
                            confirm_text: "Continua",
                            cancel_text: "Annulla",
                            timeout_seconds: PLAYER_DISCONNECT_MODAL_TIMEOUT_SECONDS
                        });
                    } catch (e: any) {
                        console.log("could not open modal 'Conferma Connessione'", e);

                        // User cancelled OR timeout expired, redirect to home
                        goto("/");
                        return;
                    }
                }
            }
        }

        // User confirmed or is master/admin, show chat
        should_show_chat = true;
    });

    /**
     * Handles loading more messages (infinite scroll)
     */
    const handleLoadMore = async () => {
        if (is_loading || !has_more) return;

        is_loading = true;

        try {
            // Get the oldest message ID for pagination
            const oldest_message_id = messages.length > 0 ? messages[0].id : undefined;

            // Fetch more messages
            const response = await fetch(
                `/api/chat/${data.location.id}/messages?before_id=${oldest_message_id}`
            );

            if (response.ok) {
                const result: PaginatedMessagesResponse = await response.json();
                const new_messages = result.data.messages;

                if (new_messages.length > 0) {
                    // API returns newest-first; reverse to oldest-first before prepending
                    const older_messages = [...new_messages].reverse();
                    messages = [...older_messages, ...messages];
                    has_more = result.data.has_more;
                } else {
                    has_more = false;
                }
            }
        } catch (error) {
            console.error("Error loading more messages:", error);
        } finally {
            is_loading = false;
        }
    };

    /**
     * Loads the entire location history at once (admin only). Replaces the whole
     * message list and disables further pagination since everything is loaded.
     */
    const handleLoadAllHistory = async () => {
        if (is_loading) return;

        is_loading = true;

        try {
            const response = await fetch(`/api/chat/${data.location.id}/messages?all=true`);

            if (response.ok) {
                const result: PaginatedMessagesResponse = await response.json();
                // API returns newest-first; reverse to oldest-first to match render order
                messages = [...result.data.messages].reverse();
                has_more = result.data.has_more;
            }
        } catch (error) {
            console.error("Error loading full history:", error);
        } finally {
            is_loading = false;
        }
    };

    /**
     * Handles refresh messages (reload latest messages)
     */
    const handleRefreshMessages = async () => {
        try {
            const response = await fetch(`/api/chat/${data.location.id}/messages`);

            if (response.ok) {
                const result: PaginatedMessagesResponse = await response.json();
                // API returns newest-first; reverse to oldest-first to match render order
                messages = [...result.data.messages].reverse();
                has_more = result.data.has_more;
            }
        } catch (error) {
            console.error("Error refreshing messages:", error);
        }
    };

    /**
     * Handles dice roll cancellation
     * Removed - handled directly in dice_roll_display component
     */
</script>

<div class="chat-page-container">
    {#if should_show_chat}
        <ChatRoom
            {messages}
            location={data.location}
            present_characters={data.present_characters}
            all_characters={data.all_characters}
            all_abilities={data.all_abilities}
            has_more_messages={has_more}
            is_loading_messages={is_loading}
            max_message_length={data.max_message_length}
            other_location_name={data.other_location_name}
            onloadmore={handleLoadMore}
            onloadall={handleLoadAllHistory}
            onrefresh={handleRefreshMessages} />
    {:else}
        <div class="loading-container">
            <p>Caricamento...</p>
        </div>
    {/if}
</div>

<style>
    .chat-page-container {
        display: flex;
        flex-direction: column;
        height: 100dvh;
        width: 100%;
    }

    .chat-page-container :global(.chat-nav) {
        padding: 1rem;
        background-color: var(--bs-body-bg);
        border-bottom: 1px solid var(--bs-border-color);
    }

    .loading-container {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 100%;
        width: 100%;
    }
</style>
