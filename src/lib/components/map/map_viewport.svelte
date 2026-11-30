<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import MapLabels from '$components/map/map_labels.svelte';
	import { mapManager } from '$lib/managers/map_manager.svelte';
	import {
		MAP_VIEWBOX_WIDTH,
		MAP_VIEWBOX_HEIGHT,
		MAP_WHEEL_ZOOM_SENSITIVITY,
		MAP_MAX_SCALE,
		MAP_KEYBOARD_PAN_STEP
	} from '$config/map';

	const HIGHLIGHT_CLASS = 'neighborhood-highlight';
	const ACTIVE_CLASS = 'active';

	let viewport_el: HTMLDivElement | undefined = $state(undefined);
	let resize_observer: ResizeObserver | null = null;
	let wheel_raf_id: number | null = null;
	let pending_wheel_delta = 0;
	let pending_wheel_x = 0;
	let pending_wheel_y = 0;

	// -- Drag state --
	let drag_start_x = 0;
	let drag_start_y = 0;
	let drag_start_tx = 0;
	let drag_start_ty = 0;
	let drag_pointer_id: number | null = null;
	let move_raf_id: number | null = null;
	let pending_move_x = 0;
	let pending_move_y = 0;

	/** Initialize viewport dimensions and start observing resize */
	const initViewport = (): void => {
		if (!viewport_el) {
			return;
		}

		const rect = viewport_el.getBoundingClientRect();
		mapManager.setViewportDimensions(rect.width, rect.height);
		mapManager.resetZoom();

		resize_observer = new ResizeObserver((entries) => {
			for (const entry of entries) {
				const { width, height } = entry.contentRect;
				mapManager.setViewportDimensions(width, height);
				// Re-clamp transform after resize to maintain cover
				mapManager.setTransform(mapManager.transform);
			}
		});

		resize_observer.observe(viewport_el);
	};

	/** Handle mouse wheel for zoom toward cursor */
	const handleWheel = (event: WheelEvent): void => {
		event.preventDefault();

		const rect = viewport_el?.getBoundingClientRect();
		if (!rect) {
			return;
		}

		pending_wheel_delta += event.deltaY;
		pending_wheel_x = event.clientX - rect.left;
		pending_wheel_y = event.clientY - rect.top;

		if (wheel_raf_id === null) {
			wheel_raf_id = requestAnimationFrame(processWheel);
		}
	};

	/** Process accumulated wheel delta in a single rAF */
	const processWheel = (): void => {
		wheel_raf_id = null;
		const scale_delta = -pending_wheel_delta * MAP_WHEEL_ZOOM_SENSITIVITY;
		const new_scale = mapManager.transform.scale + scale_delta;
		pending_wheel_delta = 0;

		// Temporarily disable CSS transition for smooth wheel zoom
		mapManager.is_dragging = true;
		mapManager.zoomAtPoint(pending_wheel_x, pending_wheel_y, new_scale);

		// Re-enable transition after a short delay
		requestAnimationFrame(() => {
			mapManager.is_dragging = false;
		});
	};

	/** Start dragging */
	const handlePointerDown = (event: PointerEvent): void => {
		// Only handle primary button (left click)
		if (event.button !== 0) {
			return;
		}

		// Don't start drag if the target is a button (label click)
		if ((event.target as HTMLElement).closest('button')) {
			return;
		}

		drag_pointer_id = event.pointerId;
		drag_start_x = event.clientX;
		drag_start_y = event.clientY;
		drag_start_tx = mapManager.transform.x;
		drag_start_ty = mapManager.transform.y;
		mapManager.is_dragging = true;

		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
	};

	/** Handle drag movement, throttled via rAF */
	const handlePointerMove = (event: PointerEvent): void => {
		if (drag_pointer_id === null || event.pointerId !== drag_pointer_id) {
			return;
		}

		pending_move_x = event.clientX;
		pending_move_y = event.clientY;

		if (move_raf_id === null) {
			move_raf_id = requestAnimationFrame(processMove);
		}
	};

	/** Apply drag delta in a single rAF */
	const processMove = (): void => {
		move_raf_id = null;
		const dx = pending_move_x - drag_start_x;
		const dy = pending_move_y - drag_start_y;

		mapManager.setTransform({
			x: drag_start_tx + dx,
			y: drag_start_ty + dy,
			scale: mapManager.transform.scale
		});
	};

	/** End dragging */
	const handlePointerUp = (event: PointerEvent): void => {
		if (drag_pointer_id === null || event.pointerId !== drag_pointer_id) {
			return;
		}

		drag_pointer_id = null;
		mapManager.is_dragging = false;

		if (move_raf_id !== null) {
			cancelAnimationFrame(move_raf_id);
			move_raf_id = null;
		}
	};

	/** Handle keyboard navigation */
	const handleKeyDown = (event: KeyboardEvent): void => {
		const step = MAP_KEYBOARD_PAN_STEP;

		switch (event.key) {
			case 'ArrowLeft':
				event.preventDefault();
				mapManager.setTransform({
					...mapManager.transform,
					x: mapManager.transform.x + step
				});
				break;
			case 'ArrowRight':
				event.preventDefault();
				mapManager.setTransform({
					...mapManager.transform,
					x: mapManager.transform.x - step
				});
				break;
			case 'ArrowUp':
				event.preventDefault();
				mapManager.setTransform({
					...mapManager.transform,
					y: mapManager.transform.y + step
				});
				break;
			case 'ArrowDown':
				event.preventDefault();
				mapManager.setTransform({
					...mapManager.transform,
					y: mapManager.transform.y - step
				});
				break;
			case '+':
			case '=':
				event.preventDefault();
				mapManager.zoomIn();
				break;
			case '-':
				event.preventDefault();
				mapManager.zoomOut();
				break;
			case '0':
				event.preventDefault();
				mapManager.resetZoom();
				break;
		}
	};

	/** Toggle 'active' class on neighborhood overlay paths based on hovered group */
	$effect(() => {
		const handle = mapManager.hovered_group_handle;
		const svg_container = viewport_el?.querySelector('.map-svg');
		if (!svg_container) {
			return;
		}

		const all_overlays = svg_container.querySelectorAll(`.${HIGHLIGHT_CLASS}`);
		for (const el of all_overlays) {
			el.classList.remove(ACTIVE_CLASS);
		}

		if (handle) {
			const target = svg_container.querySelector(`#${CSS.escape(handle)}`);
			target?.classList.add(ACTIVE_CLASS);
		}
	});

	onMount(() => {
		initViewport();
	});

	onDestroy(() => {
		if (resize_observer) {
			resize_observer.disconnect();
		}
		if (wheel_raf_id !== null) {
			cancelAnimationFrame(wheel_raf_id);
		}
		if (move_raf_id !== null) {
			cancelAnimationFrame(move_raf_id);
		}
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
	class="map-viewport"
	bind:this={viewport_el}
	onwheel={handleWheel}
	onpointerdown={handlePointerDown}
	onpointermove={handlePointerMove}
	onpointerup={handlePointerUp}
	onpointercancel={handlePointerUp}
	onkeydown={handleKeyDown}
	ondragstart={(e) => e.preventDefault()}
	onselectstart={(e) => e.preventDefault()}
	tabindex="0"
	role="application"
	aria-label="Mappa interattiva di New Orleans"
>
	<div
		class="map-inner"
		class:dragging={mapManager.is_dragging}
		style:--tx="{mapManager.transform.x}px"
		style:--ty="{mapManager.transform.y}px"
		style:--scale={mapManager.transform.scale}
		style:--svg-width="{MAP_VIEWBOX_WIDTH}px"
		style:--svg-height="{MAP_VIEWBOX_HEIGHT}px"
	>
		<div class="map-svg" aria-label="Mappa di New Orleans" role="img">
			{@html mapManager.svg_content}
		</div>
	</div>
	<MapLabels />
</div>

<style>
	.map-viewport {
		width: 100%;
		height: 100%;
		overflow: hidden;
		cursor: grab;
		outline: none;
		position: relative;
	}

	.map-viewport:active {
		cursor: grabbing;
	}

	.map-inner {
		transform-origin: 0 0;
		transform: translate3d(var(--tx), var(--ty), 0) scale(var(--scale));
		transition: transform 300ms ease-out;
		will-change: transform;
		position: relative;
		width: var(--svg-width);
		height: var(--svg-height);
	}

	.map-inner.dragging {
		transition: none;
	}

	.map-svg {
		display: block;
		width: var(--svg-width);
		height: var(--svg-height);
		pointer-events: none;
		user-select: none;
		line-height: 0;
	}

	.map-svg :global(svg) {
		width: 100%;
		height: 100%;
	}

	.map-svg :global(.neighborhood-highlight) {
		opacity: 0;
		transition: opacity 300ms ease;
		pointer-events: none;
	}

	.map-svg :global(.neighborhood-highlight.active) {
		opacity: 1;
	}
</style>
