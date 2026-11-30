<script lang="ts">
    import { onMount } from "svelte";
    import { goto } from "$app/navigation";
    import { Button } from "@sveltestrap/sveltestrap";
    import { appStateManager } from "$lib/managers/app_state_manager.svelte";
    import { mapManager } from "$lib/managers/map_manager.svelte";
    import MapLoader from "$components/map/map_loader.svelte";
    import MapViewport from "$components/map/map_viewport.svelte";
    import MapControls from "$components/map/map_controls.svelte";

    /** Whether the SVG has finished loading */
    const svg_ready = $derived(mapManager.svg_content !== null);

    onMount(() => {
        const loadData = async (): Promise<void> => {
            await mapManager.loadLocations();
        };
        loadData();
    });
</script>

{#if appStateManager.is_mobile}
    <!-- Mobile: button list view, driven by API data when loaded, fallback to static -->
    {#if mapManager.is_data_loaded}
        <div class="map-container-mobile">
            {#each mapManager.groups as group (group.id)}
                <div class="mobile-group">
                    <h2>{group.name}</h2>
                    {#each group.locations as location (location.id)}
                        <Button
                            style="outline-gold"
                            onclick={() => goto(`/luoghi/${location.handle}`)}>
                            {location.name}
                        </Button>
                    {/each}
                </div>
            {/each}
            {#if mapManager.ungrouped.length > 0}
                <div class="mobile-group">
                    <h2>Altre Chat</h2>
                    {#each mapManager.ungrouped as location (location.id)}
                        <Button
                            style="outline-gold"
                            onclick={() => goto(`/luoghi/${location.handle}`)}>
                            {location.name}
                        </Button>
                    {/each}
                </div>
            {/if}
        </div>
    {:else if mapManager.data_error}
        <p class="text-danger p-3">{mapManager.data_error}</p>
    {:else}
        <div class="d-flex align-items-center justify-content-center p-5">
            <p class="text-secondary">Caricamento...</p>
        </div>
    {/if}
{:else}
    <!-- Desktop: interactive map -->
    <div class="map-container-desktop">
        {#if !svg_ready}
            <MapLoader />
        {:else}
            <MapViewport />
            <MapControls />
        {/if}
    </div>
{/if}

<style>
    /* Desktop interactive map container */
    .map-container-desktop {
        position: relative;
        width: 100%;
        height: 100dvh;
        overflow: hidden;
        background-color: var(--bs-body-bg);
    }

    /* Mobile button list view */
    .map-container-mobile {
        min-height: 100dvh;
        padding: 2rem 1rem;
        display: flex;
        gap: 1.5rem;
        align-items: flex-start;
        justify-content: center;
        flex-wrap: wrap;
    }

    .mobile-group {
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        gap: 0.75rem;
        flex: 1 1 20%;
    }

    .mobile-group h2 {
        text-align: center;
    }

    .map-container-mobile :global(.btn) {
        width: 10dvw;
    }

    @media (max-width: 768px) {
        .map-container-mobile :global(.btn) {
            width: 30dvw;
        }
    }
</style>
