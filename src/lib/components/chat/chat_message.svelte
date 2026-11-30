<script lang="ts">
    import DiceRollDisplay from "./dice_roll_display.svelte";
    import OffgameNoteMessage from "./message_types/offgame_note_message.svelte";
    import WhisperMessage from "./message_types/whisper_message.svelte";
    import StandardMessage from "./message_types/standard_message.svelte";
    import type { ChatMessage } from "$lib/types/chat";
    import { MESSAGE_TYPE, MESSAGE_STATUS } from "$lib/types/chat";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import type { MinimalCharacter } from "$lib/types/character";
    import type { Location } from "$lib/types/locations";

    interface Props {
        message: ChatMessage;
        location: Location;
        oncharacterclick?: (character: MinimalCharacter) => void;
        onwhisperreply?: (recipients_ids: number[]) => void;
    }

    const { message, location, oncharacterclick, onwhisperreply }: Props = $props();

    let logged_character = $derived(characterManager.getCharacter());

    /**
     * Checks if current character is mentioned in the message
     */
    const is_mentioned = $derived.by(() => {
        if (!logged_character?.name) return false;
        const mention_pattern = new RegExp(`@${logged_character.name}@`, "i");
        return mention_pattern.test(message.message);
    });

    /**
     * Gets CSS classes for the message container
     */
    const message_classes = $derived.by(() => {
        const classes = ["chat-message"];

        // Add message type class
        classes.push(message.message_type.replace("_", "-"));

        // Add deleted class if soft-deleted
        if (message.status === MESSAGE_STATUS.DELETED) {
            classes.push("deleted");
        }

        // Add mentioned class if current character is mentioned
        if (is_mentioned) {
            classes.push("mentioned");
        }

        return classes.join(" ");
    });

    /**
     * Gets first letter of character name for avatar placeholder
     */
    const getAvatarInitial = (name: string): string => {
        return name.charAt(0).toUpperCase();
    };

    /**
     * Checks if message should be completely hidden from players
     */
    const should_hide_message = $derived.by(() => {
        const is_dice_only_message =
            message.message_type === MESSAGE_TYPE.DICE_ROLL_ONLY ||
            message.message_type === MESSAGE_TYPE.DICE_ROLL_ONLY_WHISPER;

        if (!is_dice_only_message) {
            return false;
        }

        if (logged_character?.is_master) {
            return false;
        }

        if (!message.dice_rolls || message.dice_rolls.length === 0) {
            return false;
        }

        const all_hidden = message.dice_rolls.every((roll) => !roll.visible_for_players);
        return all_hidden;
    });

    /**
     * Determines if message is a whisper type
     */
    const is_whisper = $derived(
        message.message_type === MESSAGE_TYPE.WHISPER ||
            message.message_type === MESSAGE_TYPE.DICE_ROLL_ONLY_WHISPER
    );

    /**
     * Determines if message is an offgame note
     */
    const is_offgame_note = $derived(message.message_type === MESSAGE_TYPE.OFFGAME_NOTE);
</script>

{#if !should_hide_message}
    <div class={message_classes}>
        <div class="d-flex gap-3">
            <!-- Avatar -->
            {#if message.message_type !== MESSAGE_TYPE.MASTER_NOTE}
                <div class="flex-shrink-0">
                    {#if message.character?.profile_thumbnail}
                        <img
                            src={message.character.profile_thumbnail}
                            alt={message.character.name}
                            class="character-avatar" />
                    {:else}
                        <div class="character-avatar-placeholder">
                            {getAvatarInitial(message.character?.name || "?")}
                        </div>
                    {/if}
                </div>
            {/if}

            <!-- Message Content -->
            <div class="flex-grow-1">
                {#if message.status === MESSAGE_STATUS.DELETED && logged_character?.is_master}
                    <div class="text-muted fst-italic">
                        <em>Messaggio eliminato</em>
                    </div>
                {:else if is_offgame_note}
                    <OffgameNoteMessage {message} {oncharacterclick} />
                {:else if is_whisper}
                    <WhisperMessage {message} {oncharacterclick} {onwhisperreply} />
                {:else}
                    <StandardMessage {message} {oncharacterclick} />
                {/if}

                <!-- Dice Rolls -->
                {#if message.dice_rolls && message.dice_rolls.length > 0}
                    <div class="dice-rolls-container">
                        {#each message.dice_rolls as dice_roll}
                            <DiceRollDisplay {dice_roll} {location} />
                        {/each}
                    </div>
                {/if}
            </div>
        </div>
    </div>
{/if}

<style>
    .dice-rolls-container {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
    }
</style>
