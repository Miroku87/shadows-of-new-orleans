<script lang="ts">
    import { onMount, onDestroy } from "svelte";

    type TooltipPlacement = "top" | "bottom" | "left" | "right";

    interface Props {
        target: string;
        placement?: TooltipPlacement;
        delay?: number;
        content?: string;
    }

    const {
        target,
        placement = "top",
        delay = 0,
        content = ""
    }: Props = $props();

    const ARROW_SIZE = 8;
    const OFFSET = 4;

    let target_el: HTMLElement | null = null;
    let tooltip_el: HTMLDivElement | null = null;
    let show_timer: ReturnType<typeof setTimeout> | undefined;
    let is_destroyed = false;

    /** Position the tooltip and arrow relative to target */
    const positionTooltip = () => {
        if (!target_el || !tooltip_el) return;

        const target_rect = target_el.getBoundingClientRect();
        const tooltip_rect = tooltip_el.getBoundingClientRect();
        const arrow = tooltip_el.querySelector<HTMLElement>(".tooltip-arrow");

        let top = 0;
        let left = 0;

        if (placement === "top") {
            top = target_rect.top - tooltip_rect.height - OFFSET;
            left = target_rect.left + (target_rect.width - tooltip_rect.width) / 2;
            if (arrow) {
                arrow.style.bottom = `-${ARROW_SIZE}px`;
                arrow.style.left = `calc(50% - ${ARROW_SIZE / 2}px)`;
                arrow.style.borderWidth = `${ARROW_SIZE}px ${ARROW_SIZE / 2}px 0`;
                arrow.style.borderTopColor = `var(--bs-tooltip-bg)`;
            }
        } else if (placement === "bottom") {
            top = target_rect.bottom + OFFSET;
            left = target_rect.left + (target_rect.width - tooltip_rect.width) / 2;
            if (arrow) {
                arrow.style.top = `-${ARROW_SIZE}px`;
                arrow.style.left = `calc(50% - ${ARROW_SIZE / 2}px)`;
                arrow.style.borderWidth = `0 ${ARROW_SIZE / 2}px ${ARROW_SIZE}px`;
                arrow.style.borderBottomColor = `var(--bs-tooltip-bg)`;
            }
        } else if (placement === "left") {
            top = target_rect.top + (target_rect.height - tooltip_rect.height) / 2;
            left = target_rect.left - tooltip_rect.width - OFFSET;
            if (arrow) {
                arrow.style.right = `-${ARROW_SIZE}px`;
                arrow.style.top = `calc(50% - ${ARROW_SIZE / 2}px)`;
                arrow.style.borderWidth = `${ARROW_SIZE / 2}px 0 ${ARROW_SIZE / 2}px ${ARROW_SIZE}px`;
                arrow.style.borderLeftColor = `var(--bs-tooltip-bg)`;
            }
        } else {
            top = target_rect.top + (target_rect.height - tooltip_rect.height) / 2;
            left = target_rect.right + OFFSET;
            if (arrow) {
                arrow.style.left = `-${ARROW_SIZE}px`;
                arrow.style.top = `calc(50% - ${ARROW_SIZE / 2}px)`;
                arrow.style.borderWidth = `${ARROW_SIZE / 2}px ${ARROW_SIZE}px ${ARROW_SIZE / 2}px 0`;
                arrow.style.borderRightColor = `var(--bs-tooltip-bg)`;
            }
        }

        tooltip_el.style.top = `${top}px`;
        tooltip_el.style.left = `${left}px`;
    };

    /** Create and append the tooltip DOM element */
    const showTooltip = () => {
        if (is_destroyed || !target_el) return;
        hideTooltip();

        tooltip_el = document.createElement("div");
        tooltip_el.className = "tooltip app-tooltip";
        tooltip_el.setAttribute("role", "tooltip");

        const arrow = document.createElement("div");
        arrow.className = "tooltip-arrow";
        tooltip_el.appendChild(arrow);

        const inner = document.createElement("div");
        inner.className = "tooltip-inner";
        inner.textContent = content;
        tooltip_el.appendChild(inner);

        document.body.appendChild(tooltip_el);
        positionTooltip();

        target_el.setAttribute("aria-describedby", `tooltip-${target}`);
    };

    /** Remove the tooltip DOM element -- no $state involved */
    const hideTooltip = () => {
        if (tooltip_el) {
            tooltip_el.remove();
            tooltip_el = null;
        }
        if (target_el) {
            target_el.removeAttribute("aria-describedby");
        }
    };

    const handleOpen = () => {
        clearTimeout(show_timer);
        if (delay > 0) {
            show_timer = setTimeout(showTooltip, delay);
        } else {
            showTooltip();
        }
    };

    const handleClose = () => {
        clearTimeout(show_timer);
        hideTooltip();
    };

    /** Bind hover/focus listeners to the target element */
    const registerListeners = () => {
        if (!target) return;

        try {
            target_el = document.querySelector(`#${target}`);
        } catch {
            target_el = null;
        }
        if (!target_el) return;

        target_el.addEventListener("mouseenter", handleOpen);
        target_el.addEventListener("mouseleave", handleClose);
        target_el.addEventListener("focus", handleOpen);
        target_el.addEventListener("blur", handleClose);
    };

    /** Remove hover/focus listeners from the target element */
    const unregisterListeners = () => {
        if (!target_el) return;

        target_el.removeEventListener("mouseenter", handleOpen);
        target_el.removeEventListener("mouseleave", handleClose);
        target_el.removeEventListener("focus", handleOpen);
        target_el.removeEventListener("blur", handleClose);
    };

    onMount(registerListeners);

    onDestroy(() => {
        is_destroyed = true;
        unregisterListeners();
        clearTimeout(show_timer);
        hideTooltip();
    });
</script>

<svelte:head>
    <style>
        .app-tooltip.tooltip {
            position: fixed;
            z-index: 1080;
            pointer-events: none;
            display: block;
            opacity: 1;
            padding: 0;
            margin: 0;
        }

        .app-tooltip .tooltip-inner {
            padding: 4px 8px;
            font-size: 0.775rem;
            color: var(--bs-tooltip-color);
            background-color: var(--bs-tooltip-bg);
            border-radius: var(--bs-tooltip-border-radius, 0.25rem);
            text-align: center;
            white-space: nowrap;
        }

        .app-tooltip .tooltip-arrow {
            position: absolute;
            width: 0;
            height: 0;
            border-style: solid;
            border-color: transparent;
        }
    </style>
</svelte:head>
