<script lang="ts">
    import ParsedMessage from "../parsed_message.svelte";
    import type { ChatMessage } from "$lib/types/chat";
    import { MESSAGE_TYPE } from "$lib/types/chat";
    import type { MinimalCharacter } from "$lib/types/character";

    interface Props {
        message: ChatMessage;
        oncharacterclick?: (character: MinimalCharacter) => void;
    }

    const { message, oncharacterclick }: Props = $props();

    /**
     * Formats timestamp to HH:mm
     */
    const formatTime = (date: Date | string): string => {
        const real_date = date instanceof Date ? date : new Date(date);
        const hours = real_date.getHours().toString().padStart(2, "0");
        const minutes = real_date.getMinutes().toString().padStart(2, "0");
        return `${hours}:${minutes}`;
    };

    /**
     * Handles character name click
     */
    const handleCharacterClick = () => {
        if (oncharacterclick && message.character) {
            oncharacterclick({ id: message.character.id, name: message.character.name });
        }
    };
</script>

<div class="standard-message">
    <div class="d-flex justify-content-between align-items-start mb-1">
        <div>
            {#if message.message_type !== MESSAGE_TYPE.MASTER_NOTE}
                <span
                    class="character-name fw-bold"
                    role="button"
                    tabindex="0"
                    onclick={handleCharacterClick}
                    onkeydown={(e) => e.key === "Enter" && handleCharacterClick()}>
                    {message.character?.name || "Unknown"}
                </span>

                {#if message.character_tag}
                    <span class="character-tag text-muted fst-italic ms-2">
                        [{message.character_tag}]
                    </span>
                {/if}
            {/if}
        </div>

        <span class="message-timestamp text-muted small">
            {formatTime(message.created_at)}
        </span>
    </div>

    {#if message.message_tag}
        <div class="message-tag text-muted small mb-1">
            [{message.message_tag}]
        </div>
    {/if}

    {#if message.message}
        <div class="message-content mb-2">
            <ParsedMessage message={message.message} />
        </div>
    {/if}
</div>

<style>
    .character-name {
        cursor: pointer;
        user-select: none;
    }

    .character-name:hover {
        text-decoration: underline;
    }

    .message-content {
        line-height: 1.5;
    }
</style>
