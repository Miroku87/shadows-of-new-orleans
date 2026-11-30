<script lang="ts">
	import MapLabel from '$components/map/map_label.svelte';
	import { mapManager } from '$lib/managers/map_manager.svelte';
	import {
		MAP_ZOOM_THRESHOLD,
		MAP_VIEWBOX_WIDTH,
		MAP_VIEWBOX_HEIGHT,
		MAP_ALWAYS_VISIBLE_GROUP_ID
	} from '$config/map';

	const PERCENT_100 = 100;

	/** Whether we're in the group label zone (below threshold) */
	const show_groups = $derived(mapManager.transform.scale < MAP_ZOOM_THRESHOLD);

	/** Whether we're in the location label zone (at or above threshold, and not mid-zoom animation) */
	const show_locations = $derived(
		mapManager.transform.scale >= MAP_ZOOM_THRESHOLD && !mapManager.is_zooming
	);

	/** Groups whose locations are always visible regardless of zoom */
	const always_visible_groups = $derived(
		mapManager.groups.filter((g) => g.id === MAP_ALWAYS_VISIBLE_GROUP_ID)
	);

	/** Normal groups that follow zoom threshold behavior */
	const zoom_groups = $derived(
		mapManager.groups.filter((g) => g.id !== MAP_ALWAYS_VISIBLE_GROUP_ID)
	);

	/** Convert percentage coordinates (0-100) to viewport pixel coordinates */
	const toScreenX = (percent_x: number): number => {
		const t = mapManager.transform;
		return (percent_x / PERCENT_100) * MAP_VIEWBOX_WIDTH * t.scale + t.x;
	};

	/** Convert percentage coordinates (0-100) to viewport pixel coordinates */
	const toScreenY = (percent_y: number): number => {
		const t = mapManager.transform;
		return (percent_y / PERCENT_100) * MAP_VIEWBOX_HEIGHT * t.scale + t.y;
	};

	/**
	 * Visible rect in percentage coordinates (0-100), used for viewport culling.
	 * Labels outside this rect are not rendered.
	 */
	const visible_rect = $derived.by(() => {
		const t = mapManager.transform;
		const margin = 50; // px margin to render labels slightly outside viewport
		return {
			min_x: ((-t.x - margin) / t.scale / MAP_VIEWBOX_WIDTH) * PERCENT_100,
			min_y: ((-t.y - margin) / t.scale / MAP_VIEWBOX_HEIGHT) * PERCENT_100,
			max_x: ((-t.x + mapManager.viewport_width + margin) / t.scale / MAP_VIEWBOX_WIDTH) * PERCENT_100,
			max_y: ((-t.y + mapManager.viewport_height + margin) / t.scale / MAP_VIEWBOX_HEIGHT) * PERCENT_100
		};
	});

	/** Check if a point (in percentage coords) is within the visible rect */
	const isVisible = (x: number, y: number): boolean => {
		return (
			x >= visible_rect.min_x &&
			x <= visible_rect.max_x &&
			y >= visible_rect.min_y &&
			y <= visible_rect.max_y
		);
	};
</script>

<!-- Always-visible groups: show their locations at any zoom, no group label -->
{#each always_visible_groups as group (group.id)}
	{#each group.locations as location (location.id)}
		{#if location.map_x !== null && location.map_y !== null && isVisible(location.map_x, location.map_y)}
			<MapLabel
				label={location.name}
				screen_x={toScreenX(location.map_x)}
				screen_y={toScreenY(location.map_y)}
				location_handle={location.handle}
			/>
		{/if}
	{/each}
{/each}

<!-- Normal groups: group labels at low zoom -->
{#if show_groups}
	{#each zoom_groups as group (group.id)}
		{#if group.map_x !== null && group.map_y !== null && isVisible(group.map_x, group.map_y)}
			<MapLabel
				label={`${group.name}\u00A0(${group.locations.length})`}
				screen_x={toScreenX(group.map_x)}
				screen_y={toScreenY(group.map_y)}
				group_handle={group.handle}
				highlight_handle={group.handle}
			/>
		{/if}
	{/each}
{/if}

<!-- Normal groups: location labels at high zoom (delayed during zoom animation) -->
{#if show_locations}
	{#each zoom_groups as group (group.id)}
		{#each group.locations as location (location.id)}
			{#if location.map_x !== null && location.map_y !== null && isVisible(location.map_x, location.map_y)}
				<MapLabel
					label={location.name}
					screen_x={toScreenX(location.map_x)}
					screen_y={toScreenY(location.map_y)}
					location_handle={location.handle}
					highlight_handle={group.handle}
				/>
			{/if}
		{/each}
	{/each}

	{#each mapManager.ungrouped as location (location.id)}
		{#if location.map_x !== null && location.map_y !== null && isVisible(location.map_x, location.map_y)}
			<MapLabel
				label={location.name}
				screen_x={toScreenX(location.map_x)}
				screen_y={toScreenY(location.map_y)}
				location_handle={location.handle}
			/>
		{/if}
	{/each}
{/if}
