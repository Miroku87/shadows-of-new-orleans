<script lang="ts">
	import { goto } from '$app/navigation';
	import { fade } from 'svelte/transition';
	import { mapManager } from '$lib/managers/map_manager.svelte';
	import { MAP_LABEL_TRANSITION_MS } from '$config/map';

	interface Props {
		/** Label text to display */
		label: string;
		/** X position in viewport pixels */
		screen_x: number;
		/** Y position in viewport pixels */
		screen_y: number;
		/** If set, this is a group label that zooms on click */
		group_handle?: string;
		/** If set, this is a location label that navigates on click */
		location_handle?: string;
		/** Group handle used to highlight the neighborhood overlay on hover */
		highlight_handle?: string;
	}

	const {
		label,
		screen_x,
		screen_y,
		group_handle,
		location_handle,
		highlight_handle
	}: Props = $props();

	const WORDS_PER_LINE = 3;

	/** Wrap label text inserting line breaks every N words */
	const wrapped_label = $derived.by(() => {
		const words = label.split(' ');
		if (words.length <= WORDS_PER_LINE) {
			return label;
		}
		const lines: string[] = [];
		for (let i = 0; i < words.length; i += WORDS_PER_LINE) {
			lines.push(words.slice(i, i + WORDS_PER_LINE).join(' '));
		}
		return lines.join('\n');
	});

	/** Handle click: either zoom to group or navigate to location */
	const handleClick = (): void => {
		if (group_handle) {
			mapManager.zoomToGroup(group_handle);
		} else if (location_handle) {
			goto(`/luoghi/${location_handle}`);
		}
	};

	/** Show neighborhood overlay on hover */
	const handleMouseEnter = (): void => {
		if (highlight_handle) {
			mapManager.hovered_group_handle = highlight_handle;
		}
	};

	/** Hide neighborhood overlay on hover end */
	const handleMouseLeave = (): void => {
		if (highlight_handle) {
			mapManager.hovered_group_handle = null;
		}
	};
</script>

<button
	class="map-label"
	class:is-group={!!group_handle}
	class:is-location={!!location_handle}
	style:--label-x="{screen_x}px"
	style:--label-y="{screen_y}px"
	transition:fade={{ duration: MAP_LABEL_TRANSITION_MS }}
	onclick={handleClick}
	onmouseenter={handleMouseEnter}
	onmouseleave={handleMouseLeave}
	aria-label={label}
>
	{wrapped_label}
</button>

<style>
	.map-label {
		position: absolute;
		left: var(--label-x);
		top: var(--label-y);
		transform: translate(-50%, -50%);
		width: max-content;

		background-color: var(--surface);
		color: var(--gold-light);
		border: var(--stroke-hairline) solid var(--gold);
		border-radius: var(--radius-sm);
		font-family: var(--font-ui);
		box-shadow: var(--shadow-panel);
		padding: 0.25rem 0.6rem;
		font-size: 0.8rem;
		white-space: pre-line;
		text-align: center;
		cursor: pointer;
		transition: background-color 150ms ease;
	}

	.map-label:hover {
		background-color: var(--surface-raised);
	}

	.map-label:focus-visible {
		outline: var(--stroke-rule) solid var(--focus-ring);
		outline-offset: 2px;
	}

	.map-label.is-group {
		font-weight: bold;
		font-size: 0.9rem;
		padding: 0.3rem 0.75rem;
	}
</style>
