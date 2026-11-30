<script lang="ts">
    import type { CachedCharacter } from "$lib/types/character";

    interface Props {
        character?: CachedCharacter | null;
        size?: number;
    }

    let { character = null, size = 48 }: Props = $props();

    let failed_thumbnail = $state<string | null>(null);

    let show_image = $derived(
        !!character?.profile_thumbnail && character.profile_thumbnail !== failed_thumbnail
    );

    /**
     * Gets the first letter of the character name
     */
    const getInitial = (): string => {
        if (!character?.name) return "?";
        return character.name.charAt(0).toUpperCase();
    };

    /**
     * Falls back to the initial placeholder when the thumbnail cannot be loaded
     */
    const handleImageError = () => {
        failed_thumbnail = character?.profile_thumbnail ?? null;
    };
</script>

{#if show_image}
    <img
        src={character?.profile_thumbnail}
        alt={character?.name}
        class="conversation-avatar conversation-avatar-img"
        style:width="{size}px"
        style:height="{size}px"
        loading="lazy"
        onerror={handleImageError} />
{:else}
    <div
        class="conversation-avatar conversation-avatar-placeholder"
        style:width="{size}px"
        style:height="{size}px"
        style:font-size="{size * 0.5}px">
        {getInitial()}
    </div>
{/if}

<style>
    .conversation-avatar-img {
        border-radius: 50%;
        object-fit: cover;
        display: block;
    }

    .conversation-avatar-placeholder {
        border-radius: 50%;
        background-color: var(--surface-raised);
        color: var(--gold-light);
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 600;
    }
</style>
