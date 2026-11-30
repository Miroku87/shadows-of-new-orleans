<script lang="ts">
    import { Button, Icon } from "@sveltestrap/sveltestrap";
    import { appStateManager } from "$lib/managers/app_state_manager.svelte";

    /**
     * Toggle button to open/close the main menu
     */
    const handleToggle = () => {
        appStateManager.toggleMenu();
    };
</script>

{#if appStateManager.menu_collapsed}
    <button class="menu-toggle-btn" onclick={handleToggle} aria-label="Apri menu">
        <Icon name="list" />
    </button>
{/if}

<style>
    .menu-toggle-btn {
        position: fixed;
        top: 1rem;
        left: -8px;
        z-index: 998;
        background-color: var(--gold);
        color: var(--on-gold);
        border: none;
        border-radius: 0 0.375rem 0.375rem 0;
        padding: 0.75rem 0.75rem 0.75rem 1rem;
        cursor: pointer;
        box-shadow: var(--shadow-panel);
        transition:
            transform 0.2s ease,
            background-color 0.2s ease;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .menu-toggle-btn:hover {
        background-color: var(--gold-light);
        transform: translateX(8px);
    }

    .menu-toggle-btn:active {
        transform: translateX(10px);
    }

    .menu-toggle-btn :global(svg) {
        width: 24px;
        height: 24px;
    }

    @media (max-width: 768px) {
        .menu-toggle-btn {
            top: unset;
            bottom: 3rem;
        }
    }
</style>
