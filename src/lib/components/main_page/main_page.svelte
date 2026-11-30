<script lang="ts">
    import Map from "$components/map/map.svelte";

    let current_view = $state("map");
</script>

<div class="p-3 h-100">
    {#if current_view === "map"}
        <Map />
    {/if}
</div>
