<script lang="ts">
    import { MESSAGE_DELIMITERS } from "$config/message_delimiters";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import { characterCacheManager } from "$lib/managers/character_cache_manager.svelte";
    import { toastsManager } from "$lib/managers/toasts_manager.svelte";

    interface Props {
        message: string;
        inline?: boolean;
    }

    const { message, inline = false }: Props = $props();

    /**
     * Escape special regex characters in a string
     */
    const escapeRegex = (str: string): string => {
        return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    };

    /**
     * Build a regex pattern for matching content between delimiters
     */
    const buildPattern = (start_delimiter: string, end_delimiter: string): RegExp => {
        const escaped_start = escapeRegex(start_delimiter);
        const escaped_end = escapeRegex(end_delimiter);
        const negated_end = escapeRegex(end_delimiter);
        return new RegExp(`${escaped_start}([^${negated_end}]+)${escaped_end}`, "g");
    };

    /**
     * Parses special strings in message and returns array of segments
     */
    const parseMessage = (text: string): Array<{ type: string; content: string; raw: string }> => {
        const segments: Array<{ type: string; content: string; raw: string }> = [];
        let current_index = 0;

        // Regex patterns for special strings (must be complete, with closing delimiter)
        const patterns = [
            {
                type: "dialogue",
                regex: buildPattern(
                    MESSAGE_DELIMITERS.DIALOGUE_START,
                    MESSAGE_DELIMITERS.DIALOGUE_END
                )
            },
            {
                type: "ability",
                regex: buildPattern(
                    MESSAGE_DELIMITERS.ABILITY_START,
                    MESSAGE_DELIMITERS.ABILITY_END
                )
            },
            {
                type: "item",
                regex: buildPattern(MESSAGE_DELIMITERS.ITEM_START, MESSAGE_DELIMITERS.ITEM_END)
            },
            {
                type: "mention",
                regex: buildPattern(
                    MESSAGE_DELIMITERS.MENTION_START,
                    MESSAGE_DELIMITERS.MENTION_END
                )
            },
            {
                type: "free-tag",
                regex: buildPattern(
                    MESSAGE_DELIMITERS.FREE_TAG_START,
                    MESSAGE_DELIMITERS.FREE_TAG_END
                )
            }
        ];

        // Find all matches with their positions
        const matches: Array<{
            type: string;
            content: string;
            raw: string;
            start: number;
            end: number;
        }> = [];

        for (const pattern of patterns) {
            const regex = new RegExp(pattern.regex.source, "g");
            let match;

            while ((match = regex.exec(text)) !== null) {
                matches.push({
                    type: pattern.type,
                    content: match[1],
                    raw: match[0],
                    start: match.index,
                    end: match.index + match[0].length
                });
            }
        }

        // Sort matches by position
        matches.sort((a, b) => a.start - b.start);

        // Build segments
        for (const match of matches) {
            // Add plain text before match
            if (current_index < match.start) {
                segments.push({
                    type: "text",
                    content: text.slice(current_index, match.start),
                    raw: text.slice(current_index, match.start)
                });
            }

            // Add special string
            segments.push({
                type: match.type,
                content: match.content,
                raw: match.raw
            });

            current_index = match.end;
        }

        // Add remaining plain text
        if (current_index < text.length) {
            segments.push({
                type: "text",
                content: text.slice(current_index),
                raw: text.slice(current_index)
            });
        }

        return segments.length > 0 ? segments : [{ type: "text", content: text, raw: text }];
    };

    /**
     * Opens the character sheet of the mentioned character
     */
    const openMentionedCharacterSheet = async (character_name: string) => {
        await characterCacheManager.loadAll();
        const character = characterCacheManager.getCharacterByName(character_name);
        if (!character) {
            toastsManager.showToast(`Personaggio "${character_name}" non trovato`, "warning");
            return;
        }
        modalsManager
            .openModal("character_sheet", "xl", { character_id: character.id })
            .catch(ignoreClosedModal);
    };

    /**
     * Opens the game manual on the paragraph describing the ability
     */
    const openAbilityInManual = (ability_name: string) => {
        modalsManager
            .openModal("game_manual", "xl", { search_text: ability_name })
            .catch(ignoreClosedModal);
    };

    /**
     * Swallows the rejection of a modal closed by the user or already open
     */
    const ignoreClosedModal = () => {};

    const segments = $derived(parseMessage(message));
</script>

{#snippet segmentsContent()}
    {#each segments as segment, index (`${index}-${segment.raw}`)}
        {#if segment.type === "text"}
            {segment.content}
        {:else if segment.type === "dialogue"}
            <span class="dialogue">«{segment.content}»</span>
        {:else if segment.type === "ability"}
            <button
                type="button"
                class="ability"
                title="Apri nel manuale"
                onclick={() => openAbilityInManual(segment.content)}>
                {segment.content}
            </button>
        {:else if segment.type === "item"}
            <!-- TODO: show item description in popover, if any -->
            <span class="item">{segment.content}</span>
        {:else if segment.type === "mention"}
            <button
                type="button"
                class="mention"
                title="Apri la scheda"
                onclick={() => openMentionedCharacterSheet(segment.content)}>
                {segment.content}
            </button>
        {:else if segment.type === "free-tag"}
            <span class="free-tag">{segment.content}</span>
        {/if}
    {/each}
{/snippet}

{#if inline}
    <span class="parsed-message inline">{@render segmentsContent()}</span>
{:else}
    <div class="parsed-message">{@render segmentsContent()}</div>
{/if}

<style>
    .parsed-message {
        white-space: pre-wrap;
        word-break: break-word;
    }

    .parsed-message.inline {
        display: inline;
    }
</style>
