<script lang="ts">
    import "./chat.css";
    import { onMount, onDestroy } from "svelte";
    import { goto } from "$app/navigation";
    import ChatMessagesList from "./chat_messages_list.svelte";
    import MessageForm from "./message_form.svelte";
    import ChatRoomSidebar from "./chat_room_sidebar.svelte";
    import type { ChatMessage } from "$lib/types/chat";
    import { MESSAGE_TYPE } from "$lib/types/chat";
    import { settingsManager } from "$lib/managers/settings_manager.svelte";
    import { toastsManager } from "$lib/managers/toasts_manager.svelte";
    import { notificationManager } from "$lib/managers/notification_manager.svelte";
    import { ACTION_FORM_HEIGHT } from "$config/chat_client";
    import type { MinimalCharacter } from "$lib/types/character";
    import type { AbilitiesByType } from "$lib/types/ability";
    import { chatSSEManager } from "./chat_sse_manager.svelte";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { SSE_EVENT, SSE_CUSTOM_EVENTS } from "$lib/types/sse";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import type { Location } from "$lib/types/locations";
    import { SHOW_DISCONNECT_CONFIRMATION_FOR_PLAYERS } from "$config/chat_client";

    interface PresentCharacter {
        id: number;
        name: string;
        profile_thumbnail: string | null;
    }

    interface Props {
        location: Location;
        messages: ChatMessage[];
        present_characters: PresentCharacter[];
        all_characters: MinimalCharacter[];
        all_abilities: AbilitiesByType;
        has_more_messages: boolean;
        is_loading_messages: boolean;
        max_message_length?: number;
        other_location_name?: string | null;
        onloadmore: () => void;
        onloadall: () => void;
        onrefresh: () => void;
    }

    const {
        location,
        messages: initial_messages,
        present_characters: initial_present_characters,
        all_characters,
        all_abilities,
        has_more_messages,
        is_loading_messages,
        max_message_length = 5000,
        other_location_name,
        onloadmore,
        onloadall,
        onrefresh
    }: Props = $props();

    // Re-syncs from the prop when the parent replaces it (refresh / load more),
    // while still being reassignable locally for real-time SSE updates.
    let messages = $derived<ChatMessage[]>([...initial_messages]);
    // svelte-ignore state_referenced_locally
    let present_characters = $state<PresentCharacter[]>([...initial_present_characters]);
    let whisper_recipients: MinimalCharacter[] = $state([]);

    let action_form_layout = $derived(settingsManager.getSettings().chat_layout || "compact");
    let action_form_height = $derived(ACTION_FORM_HEIGHT[action_form_layout]);

    let logged_character = $derived(characterManager.getCharacter());

    /**
     * Check if user should receive notification for this message
     */
    const shouldNotifyForMessage = (
        message: ChatMessage,
        current_character_id: number,
        character_role: "admin" | "player" | "master"
    ): boolean => {
        const type = message.message_type;

        // Messaggi pubblici: notifica sempre
        if (
            type === MESSAGE_TYPE.PUBLIC ||
            type === MESSAGE_TYPE.OFFGAME_NOTE ||
            type === MESSAGE_TYPE.MASTER_NOTE ||
            type === MESSAGE_TYPE.DICE_ROLL_ONLY
        ) {
            return true;
        }

        // Whisper: notifica solo se destinatario
        if (type === MESSAGE_TYPE.WHISPER || type === MESSAGE_TYPE.DICE_ROLL_ONLY_WHISPER) {
            const recipients = message.whisper_recipients || [];

            // Verifica se l'utente è destinatario diretto
            const is_direct_recipient = recipients.some(
                (r) => r.recipient_character_id === current_character_id
            );
            if (is_direct_recipient) return true;

            // Verifica se è master/admin E c'è master_group
            const is_master_group = recipients.some((r) => r.is_master_group);
            if (is_master_group && (character_role === "master" || character_role === "admin")) {
                return true;
            }

            return false;
        }

        return false;
    };

    /**
     * Check message and send notification if applicable
     */
    const checkMessageAndNotify = (message: ChatMessage) => {
        if (!logged_character) return;

        const current_character_id = logged_character.id;
        const character_role = logged_character.role;
        const settings = settingsManager.getSettings();

        // 1. Controllo impostazioni chat_notifications_enabled
        if (!settings.chat_notifications_enabled) return;

        // 2. Verifica permessi concessi (già richiesti al login)
        if (notificationManager.permission !== "granted") return;

        // 3. Verifica tab visibile/focus (NON notificare se visibile)
        if (notificationManager.isTabVisible()) return;

        // 4. Verifica che il messaggio sia nella location dove l'utente è presente
        if (message.location_id !== location.id) return;

        // 5. NON notificare messaggi inviati da se stessi
        if (message.character_id === current_character_id) return;

        // 6. Filtra per visibilità messaggio (whisper logic)
        const should_notify = shouldNotifyForMessage(
            message,
            current_character_id,
            character_role as "admin" | "player" | "master"
        );
        if (!should_notify) return;

        // 7. Mostra notifica
        const character_name = message.character?.name || "Utente Sconosciuto";
        const message_preview =
            message.message.substring(0, 50) + (message.message.length > 50 ? "..." : "");

        notificationManager.showNotification({
            title: `Nuovo messaggio in ${location.name}`,
            body: `${character_name}: ${message_preview}`,
            icon: message.character?.profile_thumbnail || undefined,
            tag: `chat-${location.id}-${message.id}`,
            data: { location_id: location.id, message_id: message.id },
            onClick: () => {
                window.focus();
                goto(`/luoghi/${location.handle}/`);
            }
        });
    };

    /**
     * Handle new message event from SSE with notification support
     */
    const handleNewMessage = async (data?: Record<string, unknown>) => {
        if (!data) return;
        const message = data.message as ChatMessage;
        if (!message) return;

        messages = [...messages, message];
        checkMessageAndNotify(message);
    };

    /**
     * Handle message deleted event from SSE
     */
    const handleMessageDeleted = (data?: Record<string, unknown>) => {
        if (!data) return;
        const message_id = data.message_id as number;
        if (message_id) {
            messages = messages.map((msg) =>
                msg.id === message_id ? { ...msg, status: "deleted" as const } : msg
            );
        }
    };

    /**
     * Handle dice roll canceled event from SSE
     */
    const handleDiceRollCanceled = (data?: Record<string, unknown>) => {
        if (!data) return;
        const dice_roll_id = data.dice_roll_id as number;
        if (dice_roll_id) {
            messages = messages.map((msg) => {
                if (msg.dice_rolls) {
                    return {
                        ...msg,
                        dice_rolls: msg.dice_rolls.map((roll) =>
                            roll.id === dice_roll_id
                                ? { ...roll, status: "canceled" as const }
                                : roll
                        )
                    };
                }
                return msg;
            });
        }
    };

    /**
     * Handle character joined event from SSE
     */
    const handleCharacterJoined = (data?: Record<string, unknown>) => {
        if (!data) return;
        const character = data.character as PresentCharacter;
        if (character && !present_characters.find((c) => c.id === character.id)) {
            present_characters = [...present_characters, character];
        }
    };

    /**
     * Handle character left event from SSE
     */
    const handleCharacterLeft = (data?: Record<string, unknown>) => {
        if (!data) return;
        const character_id = data.character_id as number;
        if (character_id) {
            present_characters = present_characters.filter((c) => c.id !== character_id);
        }
    };

    /**
     * Handle character writing event from SSE
     */
    const handleCharacterWriting = (data?: Record<string, unknown>) => {
        if (!data) return;
        const character_id = data.character_id as number;
        const is_writing = data.is_writing as boolean;
        console.log(`Character ${character_id} is ${is_writing ? "writing" : "not writing"}`);
        // TODO: Show/hide typing indicator in UI
    };

    /**
     * Handle character activity changed event from SSE
     */
    const handleCharacterActivityChanged = (data?: Record<string, unknown>) => {
        if (!data) return;
        const character_id = data.character_id as number;
        const activity = data.activity as string;
        console.log(`Character ${character_id} activity changed to ${activity}`);
        // TODO: Update character activity status in UI
    };

    /**
     * Handle XP gained event from SSE
     */
    const handleXpGained = (data?: Record<string, unknown>) => {
        if (!data) return;

        const new_total_xp = data.new_total_xp as number;

        if (new_total_xp !== undefined && logged_character) {
            logged_character.experience = new_total_xp;
        }
    };

    /**
     * Handles character click on sidebar
     */
    const handleSideBarCharacterClick = (character: MinimalCharacter) => {
        modalsManager.openModal("character_sheet", "xl", { character_id: character.id });
    };

    /**
     * Handles character click on mesages list
     */
    const handleMessageListCharacterClick = (character: MinimalCharacter) => {
        whisper_recipients.push(character);
        // TODO: add toast notification of what happened
    };

    /**
     * Handles whisper reply - pre-fills form with whisper recipients
     * Recipients include the original sender and all original recipients, excluding the logged character
     */
    const handleWhisperReply = (recipients_ids: number[]) => {
        if (!logged_character) return;
        // TODO: check that Master reply works

        // Filter out the logged character ID
        const filtered_ids = recipients_ids.filter((id) => id !== logged_character.id);

        // Map IDs to MinimalCharacter objects
        let recipients = filtered_ids
            .map((id) => all_characters.find((c) => c.id === id))
            .filter((c): c is MinimalCharacter => c !== undefined);

        if (recipients_ids.includes(0)) recipients = [{ id: 0, name: "Master" }, ...recipients];

        // Set whisper recipients
        whisper_recipients = recipients;
    };

    /**
     * Handle when character is disconnected from a location (switched to another location)
     */
    const handleDisconnectedFromLocation = () => {
        // Redirect to map when disconnected from this location
        goto("/");
    };

    /**
     * Handles force disconnect event from server (player entered another location)
     */
    const handleForceDisconnect = () => {
        // Redirect to map when forcefully disconnected by server
        goto("/");
    };

    /**
     * Handles refresh chat button click - calls parent callback and shows toast
     */
    const handleRefreshMessages = async () => {
        try {
            await onrefresh();
            toastsManager.showToast("Chat ricaricata", "success", 2000);
        } catch (error) {
            console.error("Error refreshing messages:", JSON.stringify(error, null, 5));
            toastsManager.showToast("Errore durante il caricamento dei messaggi", "error", 3000);
        }
    };

    onMount(async () => {
        if (!logged_character) {
            console.error("Cannot connect to SSE: No logged character");
            return;
        }

        // Determine if should participate
        // Players always participate (participate=true)
        // Masters/Admins can be spectators (participate=false by default)
        const should_participate = logged_character.role === "player";

        // Connect to SSE with participate flag
        // Note: Modal confirmation for players is handled in +page.svelte before rendering this component
        chatSSEManager.connect(location.id, logged_character.id, should_participate);

        // Register event listeners
        chatSSEManager.on(SSE_EVENT.NEW_MESSAGE, handleNewMessage);
        chatSSEManager.on(SSE_EVENT.MESSAGE_DELETED, handleMessageDeleted);
        chatSSEManager.on(SSE_EVENT.DICE_ROLL_CANCELED, handleDiceRollCanceled);
        chatSSEManager.on(SSE_EVENT.CHARACTER_JOINED, handleCharacterJoined);
        chatSSEManager.on(SSE_EVENT.CHARACTER_LEFT, handleCharacterLeft);
        chatSSEManager.on(SSE_EVENT.CHARACTER_WRITING, handleCharacterWriting);
        chatSSEManager.on(SSE_EVENT.CHARACTER_ACTIVITY_CHANGED, handleCharacterActivityChanged);
        chatSSEManager.on(SSE_EVENT.XP_GAINED, handleXpGained);

        // Register listener for disconnection from this location
        chatSSEManager.on(
            SSE_CUSTOM_EVENTS.DISCONNECTED_FROM_LOCATION,
            handleDisconnectedFromLocation
        );

        // Register listener for force disconnect from server (e.g., player entered another location)
        chatSSEManager.on(SSE_CUSTOM_EVENTS.FORCE_DISCONNECT, handleForceDisconnect);
    });

    onDestroy(() => {
        // Remove disconnect listeners
        chatSSEManager.off(
            SSE_CUSTOM_EVENTS.DISCONNECTED_FROM_LOCATION,
            handleDisconnectedFromLocation
        );
        chatSSEManager.off(SSE_CUSTOM_EVENTS.FORCE_DISCONNECT, handleForceDisconnect);

        // Disconnect from SSE (this will also clean up all callbacks)
        chatSSEManager.disconnect();
    });
</script>

<div class="chat-room">
    <div class="chat-room-main">
        <div class="messages-section">
            <ChatMessagesList
                {messages}
                {location}
                has_more={has_more_messages}
                is_loading={is_loading_messages}
                oncharacterclick={handleMessageListCharacterClick}
                onwhisperreply={handleWhisperReply}
                {onloadmore} />
        </div>

        <div class="form-section" style:--layout-height={action_form_height}>
            <MessageForm
                {location}
                {all_characters}
                {all_abilities}
                {max_message_length}
                {other_location_name}
                bind:whisper_recipients
                characters_in_location={present_characters} />
        </div>
    </div>

    <ChatRoomSidebar
        {location}
        {present_characters}
        is_loading={is_loading_messages}
        oncharacterclick={handleSideBarCharacterClick}
        onrefresh={handleRefreshMessages}
        {onloadall} />
</div>

<style>
    .chat-room {
        display: flex;
        height: 100%;
        width: 100%;
        overflow: hidden;
    }

    .chat-room-main {
        flex: 1;
        display: flex;
        flex-direction: column;
        overflow: hidden;
    }

    .messages-section {
        flex: 1;
        overflow: hidden;
    }

    .form-section {
        border-top: 1px solid var(--bs-border-color);
        background-color: var(--bs-body-bg);
        min-height: 250px;
        height: var(--layout-height, "20dvh");
        overflow: hidden;
    }

    @media (max-width: 768px) {
        .form-section {
            height: 0;
            min-height: 0;
        }
    }
</style>
