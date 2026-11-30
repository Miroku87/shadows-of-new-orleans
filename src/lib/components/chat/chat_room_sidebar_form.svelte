<script lang="ts">
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import type { MinimalCharacter } from "$lib/types/character";

    interface PresentCharacter {
        id: number;
        name: string;
        profile_thumbnail: string | null;
    }

    interface Props {
        location_name: string;
        present_characters: PresentCharacter[];
        oncharacterclick: (character: MinimalCharacter) => void;
    }

    const { location_name, present_characters, oncharacterclick }: Props = $props();

    let logged_character = $derived(characterManager.getCharacter());

    /**
     * Handles character click
     */
    const handleCharacterClick = (character: PresentCharacter) => {
        const { profile_thumbnail, ...minimal_character } = character;
        oncharacterclick(minimal_character);
    };

    /**
     * Gets first letter of character name for avatar placeholder
     */
    const getAvatarInitial = (name: string): string => {
        return name.charAt(0).toUpperCase();
    };

    // TODO: add new present_characters in real-time
</script>

<div class="chat-room-sidebar">
    <div class="sidebar-header">
        <h5 class="mb-2">{location_name}</h5>
        <div class="text-muted small">
            <span class="character-count">{present_characters.length}</span>
            {present_characters.length === 1 ? "personaggio presente" : "personaggi presenti"}
        </div>
    </div>

    <div class="characters-list">
        {#if present_characters.length === 0}
            <div class="empty-state">
                <p class="text-muted small">Nessun personaggio presente in questa location.</p>
            </div>
        {:else}
            {#each present_characters as character (character.id)}
                <div
                    class="character-item"
                    class:current-character={character.id === logged_character?.id}
                    role="button"
                    tabindex="0"
                    onclick={() => handleCharacterClick(character)}
                    onkeydown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleCharacterClick(character);
                        }
                    }}>
                    <div class="d-flex align-items-center gap-2">
                        <div class="position-relative">
                            {#if character.profile_thumbnail}
                                <img
                                    src={character.profile_thumbnail}
                                    alt={character.name}
                                    class="character-avatar-small" />
                            {:else}
                                <div class="character-avatar-placeholder-small">
                                    {getAvatarInitial(character.name)}
                                </div>
                            {/if}
                            <span class="online-indicator"></span>
                        </div>
                        <div class="character-name">{character.name}</div>
                    </div>
                </div>
            {/each}
        {/if}
    </div>
</div>
