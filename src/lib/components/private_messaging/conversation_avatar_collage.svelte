<script lang="ts">
    import type { PrivateMessageType } from "$lib/types/private_messages";
    import type { CachedCharacter } from "$lib/types/character";
    import ConversationAvatar from "./conversation_avatar.svelte";
    import { characterCacheManager } from "$lib/managers/character_cache_manager.svelte";

    interface Props {
        participant_ids: number[];
        participant_names?: Record<number, string>;
        unread_count: number;
        type: PrivateMessageType;
    }

    let { participant_ids = [], participant_names = {}, unread_count = 0, type = "in_game" }: Props = $props();

    // Get characters from cache, with fallback to name-only placeholder
    const participants = $derived(
        participant_ids.map((id) => {
            const cached = characterCacheManager.getCharacter(id);
            if (cached) return cached;

            // Fallback: create minimal character with name for initial letter display
            const name = participant_names[id] || "?";
            return {
                id,
                name,
                profile_thumbnail: null,
                role: "player"
            } as CachedCharacter;
        })
    );

    // Determine layout based on participant count
    const is_single = $derived(participants.length === 1);
    const is_grid = $derived(participants.length > 1);
    const remaining_count = $derived(participants.length > 4 ? participants.length - 4 : 0);

    // Get first 4 participants for grid
    const grid_participants = $derived(participants.slice(0, 4));

    // Badge classes
    const badge_class = $derived(type === "in_game" ? "" : "off-game");

    // Display unread count or "99+"
    const display_count = $derived(unread_count > 99 ? "99+" : unread_count.toString());
</script>

<div class="avatar-collage-container">
    {#if is_single && participants[0]}
        <!-- Single avatar -->
        <div class="avatar-collage-single">
            <ConversationAvatar character={participants[0]} size={48} />
        </div>
    {:else if participants.length === 0}
        <!-- Fallback when no participants resolved -->
        <div class="avatar-collage-single">
            <ConversationAvatar character={null} size={48} />
        </div>
    {:else if is_grid}
        <!-- Grid of avatars -->
        <div class="avatar-collage-grid qty-{participants.length}">
            {#each grid_participants as participant}
                <ConversationAvatar character={participant} size={48} />
            {/each}
        </div>

        <!-- Overlay for 5+ participants -->
        {#if remaining_count > 0}
            <div class="avatar-collage-overlay">
                +{remaining_count}
            </div>
        {/if}
    {/if}

    <!-- Unread badge -->
    {#if unread_count > 0}
        <div class="unread-badge {badge_class}">
            {display_count}
        </div>
    {/if}
</div>

<style>
    .avatar-collage-container {
        position: relative;
        width: 60px;
        height: 60px;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .avatar-collage-single {
        width: 48px;
        height: 48px;
        border-radius: 50%;
        overflow: hidden;
    }

    .avatar-collage-grid {
        position: relative;
        width: 48px;
        height: 48px;
    }

    .avatar-collage-grid :global(.conversation-avatar) {
        position: absolute;
        top: 0;
        left: 0;
    }

    .avatar-collage-grid.qty-2 :global(.conversation-avatar:nth-child(1)) {
        /* show the first vertical half of the avatar */
        clip-path: inset(0 50% 0 0);
    }

    .avatar-collage-grid.qty-2 :global(.conversation-avatar:nth-child(2)) {
        /* show the second vertical half of the avatar */
        clip-path: inset(0 0 0 50%);
    }

    .avatar-collage-grid.qty-3 :global(.conversation-avatar:nth-child(1)) {
        /* show the top horizontal half of the avatar */
        clip-path: inset(0 0 50% 0);
    }

    .avatar-collage-grid.qty-3 :global(.conversation-avatar:nth-child(2)) {
        /* show the bottom left quarter of the avatar */
        clip-path: inset(50% 0 0 50%);
    }

    .avatar-collage-grid.qty-3 :global(.conversation-avatar:nth-child(3)) {
        /* show the bottom right quarter of the avatar */
        clip-path: inset(50% 50% 0 0);
    }

    .avatar-collage-grid.qty-4 :global(.conversation-avatar:nth-child(1)) {
        /* show the top left quarter of the avatar */
        clip-path: inset(0 0 50% 50%);
    }

    .avatar-collage-grid.qty-4 :global(.conversation-avatar:nth-child(2)) {
        /* show the top right quarter of the avatar */
        clip-path: inset(0 50% 50% 0);
    }

    .avatar-collage-grid.qty-4 :global(.conversation-avatar:nth-child(3)) {
        /* show the bottom left quarter of the avatar */
        clip-path: inset(50% 0 0 50%);
    }

    .avatar-collage-grid.qty-4 :global(.conversation-avatar:nth-child(4)) {
        /* show the bottom right quarter of the avatar */
        clip-path: inset(50% 50% 0 0);
    }

    .avatar-collage-item {
        width: 23px;
        height: 23px;
        border-radius: 4px;
        overflow: hidden;
    }

    .avatar-collage-overlay {
        position: absolute;
        bottom: 4px;
        right: 4px;
        width: 24px;
        height: 24px;
        background-color: var(--scrim);
        color: var(--ink);
        font-size: 0.65rem;
        font-weight: 600;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 4px;
        z-index: 1;
    }

    .unread-badge {
        position: absolute;
        top: -8px;
        left: -8px;
        min-width: 20px;
        height: 20px;
        padding: 0 6px;
        border-radius: 10px;
        background-color: var(--gold);
        color: var(--on-gold);
        font-size: 0.7rem;
        font-weight: 600;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 2;
        border: 2px solid var(--bs-body-bg);
    }

    .unread-badge.off-game {
        background-color: var(--bs-success);
    }
</style>
