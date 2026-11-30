<script lang="ts">
	import { mapManager } from '$lib/managers/map_manager.svelte';
	import { MAP_MAX_SCALE } from '$config/map';

	const is_at_min = $derived(mapManager.transform.scale <= mapManager.min_scale);
	const is_at_max = $derived(mapManager.transform.scale >= MAP_MAX_SCALE);
</script>

<div class="map-controls">
	<button
		class="control-btn"
		onclick={() => mapManager.zoomIn()}
		disabled={is_at_max}
		aria-label="Aumenta zoom"
	>
		+
	</button>
	<button
		class="control-btn"
		onclick={() => mapManager.zoomOut()}
		disabled={is_at_min}
		aria-label="Diminuisci zoom"
	>
		&minus;
	</button>
	<button
		class="control-btn reset-btn"
		onclick={() => mapManager.resetZoom()}
		aria-label="Reimposta zoom"
	>
		&#8634;
	</button>
</div>

<style>
	.map-controls {
		position: absolute;
		bottom: 1rem;
		right: 1rem;
		z-index: 10;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.control-btn {
		width: 2.5rem;
		height: 2.5rem;
		border: var(--stroke-hairline) solid var(--gold);
		border-radius: var(--radius-sm);
		background-color: var(--surface);
		color: var(--gold-light);
		font-family: var(--font-ui);
		box-shadow: var(--shadow-panel);
		font-size: 1.2rem;
		font-weight: bold;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: background-color 150ms ease;
	}

	.control-btn:hover:not(:disabled) {
		background-color: var(--surface-raised);
	}

	.control-btn:disabled {
		opacity: 0.4;
		cursor: default;
	}

	.control-btn:focus-visible {
		outline: var(--stroke-rule) solid var(--focus-ring);
		outline-offset: 2px;
	}

	.reset-btn {
		margin-top: 0.25rem;
		font-size: 1.4rem;
	}
</style>
