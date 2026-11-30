<script lang="ts">
    import type { Snippet } from "svelte";

    interface Props {
        children: Snippet<[]>;
        class?: string;
    }

    const { children, class: extra_class }: Props = $props();
</script>

<!-- Gilt Art Nouveau frame; decorations are fixed px, so it stretches in any direction -->
<div class={["sono-frame", extra_class]}>
    <span class="sono-frame__crest sono-frame__crest--top" aria-hidden="true"></span>
    <span class="sono-frame__crest sono-frame__crest--bottom" aria-hidden="true"></span>
    <div class="sono-frame__content">
        {@render children()}
    </div>
</div>

<style>
    .sono-frame {
        --frame-gap: 56px;
        --frame-inset: 14px;
        --frame-inner-gap: 120px;
        --frame-ring: 9px;
        position: relative;
        isolation: isolate;
        min-width: 280px;
        min-height: 200px;
        margin-block: 24px;
    }

    .sono-frame::before,
    .sono-frame::after {
        content: "";
        position: absolute;
        z-index: -1;
        background: var(--gold-gradient);
        pointer-events: none;
    }

    /* Outer line: scooped corners, top and bottom split around the crest. */
    .sono-frame::before {
        inset: 0;
        --scoop-r: var(--frame-corner);
        --scoop-w: var(--stroke-frame);
        --_seg: calc(50% - var(--scoop-t) - var(--frame-gap) / 2);
        --scoop-tops:
            linear-gradient(#000 0 0) left var(--scoop-t) top 0 / var(--_seg) var(--scoop-w) no-repeat,
            linear-gradient(#000 0 0) right var(--scoop-t) top 0 / var(--_seg) var(--scoop-w) no-repeat,
            linear-gradient(#000 0 0) left var(--scoop-t) bottom 0 / var(--_seg) var(--scoop-w) no-repeat,
            linear-gradient(#000 0 0) right var(--scoop-t) bottom 0 / var(--_seg) var(--scoop-w) no-repeat;
        mask: var(--scoop-line);
    }

    /*
      Inner line: concentric with the outer one (radius corner + inset around the same corner, meeting
      the edge at sqrt(54^2 - 14^2) - 14 = 38.2px), split at the center where each end curls into a ring.
    */
    .sono-frame::after {
        inset: var(--frame-inset);
        --scoop-r: calc(var(--frame-corner) + var(--frame-inset));
        --scoop-o: var(--frame-inset);
        --scoop-t: 38.2px;
        --scoop-w: var(--stroke-rule);
        --_seg: calc(50% - var(--scoop-t) - var(--frame-inner-gap) / 2);
        --_end: calc(50% - var(--frame-inner-gap) / 2);
        --_curl: radial-gradient(circle, #0000 calc(var(--frame-ring) - var(--scoop-w)), #000 calc(var(--frame-ring) - var(--scoop-w) + 0.5px) var(--frame-ring), #0000 calc(var(--frame-ring) + 0.5px));
        --_curl-size: calc(var(--frame-ring) * 2 + 1px);
        --scoop-tops:
            linear-gradient(#000 0 0) left var(--scoop-t) top 0 / var(--_seg) var(--scoop-w) no-repeat,
            linear-gradient(#000 0 0) right var(--scoop-t) top 0 / var(--_seg) var(--scoop-w) no-repeat,
            linear-gradient(#000 0 0) left var(--scoop-t) bottom 0 / var(--_seg) var(--scoop-w) no-repeat,
            linear-gradient(#000 0 0) right var(--scoop-t) bottom 0 / var(--_seg) var(--scoop-w) no-repeat;
        mask:
            var(--scoop-line),
            var(--_curl) left var(--_end) top 0 / var(--_curl-size) var(--_curl-size) no-repeat,
            var(--_curl) right var(--_end) top 0 / var(--_curl-size) var(--_curl-size) no-repeat,
            var(--_curl) left var(--_end) bottom 0 / var(--_curl-size) var(--_curl-size) no-repeat,
            var(--_curl) right var(--_end) bottom 0 / var(--_curl-size) var(--_curl-size) no-repeat;
    }

    /* Crest: the old frontend's dome (center-decoration.svg) as a clip-path, 80x60px at half scale. */
    .sono-frame__crest {
        position: absolute;
        left: 50%;
        width: 80px;
        height: 60px;
        background: var(--gold-gradient);
        clip-path: path("M79.7 38.9s-2.5-7.9-12.5-8.4c0 0-1.8-5.9-11.6-5c-1.4-12.9-15.4-23.1-15.4-23.1c0 0-14 10.2-15.4 23.1c-9.8-.9-11.6 5-11.6 5c-9.9.5-12.5 8.4-12.5 8.4c16.5-3 36 11.2 39 13.5c.4.3.5.4.6.4c.1 0 .2-.1.6-.4c3.1-2.3 22.5-16.5 39-13.5Z");
        pointer-events: none;
    }

    .sono-frame__crest--top {
        top: 0;
        transform: translate(-50%, -54%) scale(0.5);
    }

    /* Exact mirror of the top crest across the horizontal axis. */
    .sono-frame__crest--bottom {
        bottom: 0;
        transform: translate(-50%, 54%) scale(0.5, -0.5);
    }

    .sono-frame__content {
        position: relative;
        padding: var(--space-7);
    }
</style>
