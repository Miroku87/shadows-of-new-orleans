<script lang="ts">
	import { onDestroy } from 'svelte';
	import ProgressBar from '$components/ui/progress_bar.svelte';
	import { mapManager } from '$lib/managers/map_manager.svelte';
	import { MAP_SVG_URL } from '$config/map';

	let xhr: XMLHttpRequest | null = null;

	/** Start loading the SVG file via XHR to track download progress */
	const startLoading = (): void => {
		xhr = new XMLHttpRequest();
		xhr.open('GET', MAP_SVG_URL, true);
		xhr.responseType = 'text';

		xhr.addEventListener('progress', (event: ProgressEvent) => {
			if (event.lengthComputable) {
				mapManager.svg_load_progress = Math.round((event.loaded / event.total) * 100);
			}
		});

		xhr.addEventListener('load', () => {
			if (xhr && xhr.status === 200) {
				mapManager.svg_content = xhr.responseText;
			}
		});

		xhr.addEventListener('error', () => {
			console.error('Failed to load map SVG');
		});

		xhr.send();
	};

	startLoading();

	onDestroy(() => {
		if (xhr) {
			xhr.abort();
			xhr = null;
		}
	});
</script>

<div class="map-loader">
	<p class="loading-text">Caricamento mappa...</p>
	<ProgressBar
		value={mapManager.svg_load_progress}
		max={100}
		label_type="percentage"
		color="warning"
	/>
</div>

<style>
	.map-loader {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: 100%;
		gap: 1rem;
		padding: 2rem;
	}

	.loading-text {
		color: var(--bs-secondary-color);
		font-size: 1.1rem;
	}

	.map-loader :global(.progress-container) {
		max-width: 400px;
	}
</style>
