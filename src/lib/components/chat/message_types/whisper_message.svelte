<script lang="ts">
    import { Icon, Tooltip } from "@sveltestrap/sveltestrap";
    import ParsedMessage from "../parsed_message.svelte";
    import type { ChatMessage } from "$lib/types/chat";
    import type { MinimalCharacter } from "$lib/types/character";

    interface Props {
        message: ChatMessage;
        oncharacterclick?: (character: MinimalCharacter) => void;
        onwhisperreply?: (recipients_ids: number[]) => void;
    }

    const { message, oncharacterclick, onwhisperreply }: Props = $props();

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

    /**
     * Handles whisper reply button click
     */
    const handleWhisperReply = () => {
        if (onwhisperreply && message.whisper_recipients) {
            const recipient_ids = message.whisper_recipients
                .map((r) => r.recipient_character_id)
                .filter((id): id is number => id !== null);
            let all_ids = [message.character_id, ...recipient_ids];

            const has_master_group = message.whisper_recipients.some((r) => r.is_master_group);
            if (has_master_group) {
                all_ids.push(0);
            }

            onwhisperreply(all_ids);
        }
    };

    /**
     * Gets whisper recipients as comma-separated string
     */
    const whisper_recipients_text = $derived.by(() => {
        if (!message.whisper_recipients || message.whisper_recipients.length === 0) {
            return "";
        }

        const names = message.whisper_recipients
            .map((r) => r.recipient?.name || "Unknown")
            .join(", ");

        return names;
    });
</script>

<div class="whisper-message">
    <div class="d-flex justify-content-between align-items-start mb-1">
        <div class="d-flex gap-2 align-items-center flex-wrap">
            <span
                class="character-name fw-bold"
                role="button"
                tabindex="0"
                onclick={handleCharacterClick}
                onkeydown={(e) => e.key === "Enter" && handleCharacterClick()}>
                {message.character?.name || "Unknown"}
            </span>

            <span class="text-muted small">sussurra a</span>
            <span class="whisper-recipients text-muted small fw-medium">{whisper_recipients_text}</span>
            <Icon
                name="reply-fill"
                id="reply-whisper-btn-{message.id}"
                class="whisper-reply-icon"
                role="button"
                tabindex={0}
                onclick={handleWhisperReply}
                onkeydown={(e) => e.key === "Enter" && handleWhisperReply()} />
            <Tooltip placement="right" target="reply-whisper-btn-{message.id}" theme="light">
                Rispondi
            </Tooltip>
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
