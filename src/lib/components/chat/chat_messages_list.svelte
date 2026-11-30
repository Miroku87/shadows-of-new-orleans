<script lang="ts">
    import ChatMessage from "./chat_message.svelte";
    import type { ChatMessage as ChatMessageType } from "$lib/types/chat";
    import { onMount, tick } from "svelte";
    import { AUTO_SCROLL_THRESHOLD_PX } from "$config/chat_client";
    import type { MinimalCharacter } from "$lib/types/character";
    import type { Location } from "$lib/types/locations";

    interface Props {
        messages: ChatMessageType[];
        location: Location;
        has_more: boolean;
        is_loading: boolean;
        onloadmore: () => void;
        oncharacterclick: (character: MinimalCharacter) => void;
        onwhisperreply: (recipients: number[]) => void;
    }

    const {
        messages,
        location,
        has_more,
        is_loading,
        onloadmore,
        oncharacterclick,
        onwhisperreply
    }: Props = $props();

    let container_element: HTMLDivElement | undefined = $state();
    let load_trigger_element: HTMLDivElement | undefined = $state();
    let should_auto_scroll = $state(true);
    let previous_messages_length = $state(0);

    /**
     * Scrolls to bottom of messages
     */
    const scrollToBottom = () => {
        if (container_element) {
            container_element.scrollTop = container_element.scrollHeight;
        }
    };

    /**
     * Checks if user is near bottom of scroll
     */
    const isNearBottom = (): boolean => {
        if (!container_element) return true;

        const position = container_element.scrollTop + container_element.clientHeight;
        const height = container_element.scrollHeight;

        return height - position < AUTO_SCROLL_THRESHOLD_PX;
    };

    /**
     * Handles scroll event
     */
    const handleScroll = () => {
        should_auto_scroll = isNearBottom();
    };

    /**
     * Triggers loading of older messages if conditions allow it
     */
    const requestLoadMore = () => {
        if (is_loading || !has_more) return;
        onloadmore();
    };

    /**
     * Auto-scroll when new messages arrive
     */
    $effect(() => {
        if (messages.length > previous_messages_length && should_auto_scroll) {
            tick().then(() => scrollToBottom());
        }
        previous_messages_length = messages.length;
    });

    /**
     * Scroll to bottom once after the first render
     */
    onMount(() => {
        scrollToBottom();
    });

    /**
     * Set up the intersection observer for infinite scroll. Re-runs whenever the
     * trigger element or the scroll container change, so the observer is always
     * bound to the live DOM node instead of stale values captured at mount time.
     * The gating on is_loading/has_more is read inside requestLoadMore at
     * intersection time, keeping the closure free of stale prop values.
     */
    $effect(() => {
        const trigger = load_trigger_element;
        const root = container_element;
        if (!trigger || !root) return;

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) requestLoadMore();
                });
            },
            {
                root,
                threshold: 0.1
            }
        );

        observer.observe(trigger);

        return () => observer.disconnect();
    });
</script>

<!-- TODO: add FAB button to go at the bottom of the messages fast -->
<div
    bind:this={container_element}
    class="chat-messages-list"
    onscroll={handleScroll}
    data-infinite-scroll>
    {#if messages.length === 0}
        <div class="empty-state">
            <p class="text-muted">Nessuna azione da visualizzare.</p>
        </div>
    {:else}
        {#if has_more}
            <div
                bind:this={load_trigger_element}
                class="load-trigger text-center py-2"
                data-infinite-scroll-trigger>
                {#if is_loading}
                    <div class="loading-indicator">
                        <div class="spinner-border spinner-border-sm" role="status">
                            <span class="visually-hidden">Caricamento...</span>
                        </div>
                    </div>
                {/if}
            </div>
        {/if}

        <div class="messages-container">
            {#each messages as message (message.id)}
                <ChatMessage {message} {location} {oncharacterclick} {onwhisperreply} />
            {/each}
        </div>
    {/if}
</div>

<style>
    .chat-messages-list {
        height: 100%;
        overflow-y: auto;
        padding: 1rem;
        display: flex;
        flex-direction: column;
    }

    .empty-state {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 100%;
        text-align: center;
    }

    .messages-container {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
    }

    .loading-indicator {
        display: flex;
        justify-content: center;
        padding: 1rem;
    }

    /* Keeps a minimum height so the IntersectionObserver can reliably detect it
       even when the spinner is not rendered. */
    .load-trigger {
        min-height: 2rem;
        flex-shrink: 0;
    }
</style>
