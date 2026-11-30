<script lang="ts">
    import type { DividerVariant } from "$lib/types/ornaments";

    interface Props {
        variant?: DividerVariant;
        plain?: boolean;
    }

    const { variant = "scroll", plain = false }: Props = $props();
</script>

<!-- Ornamental separator: a Troemys Ornaments flourish, with gilt hairlines unless plain -->
<div class={["sono-divider", `sono-divider--${variant}`, { "sono-divider--plain": plain }]} role="separator">
    <span class="sono-divider__glyph" aria-hidden="true"></span>
</div>

<style>
    .sono-divider {
        --divider-glyph: "J";
        --divider-shift: -0.07em;
        display: flex;
        align-items: center;
        gap: var(--space-3);
        color: var(--gold);
    }

    .sono-divider::before,
    .sono-divider::after {
        content: "";
        flex: 1;
        height: var(--stroke-hairline);
        background: linear-gradient(90deg, transparent, var(--gold-deep) 30%, var(--gold));
    }

    .sono-divider::after {
        background: linear-gradient(90deg, var(--gold), var(--gold-deep) 70%, transparent);
    }

    .sono-divider--plain {
        justify-content: center;
    }

    .sono-divider--plain::before,
    .sono-divider--plain::after {
        display: none;
    }

    .sono-divider__glyph::before {
        content: var(--divider-glyph);
        display: block;
        font-family: var(--font-ornament);
        font-size: var(--divider-size, 48px);
        line-height: 1;
        transform: translateY(var(--divider-shift));
    }

    /* Shifts center each glyph's ink on the rule: (ink center - 0.25em) measured from the font's metrics. */
    .sono-divider--arch { --divider-glyph: "W"; --divider-shift: 0.255em; }
    .sono-divider--bar { --divider-glyph: "L"; --divider-shift: -0.1em; }
    .sono-divider--knot { --divider-glyph: "S"; --divider-size: 72px; --divider-shift: 0.19em; }
    .sono-divider--crown { --divider-glyph: "V"; --divider-size: 72px; --divider-shift: 0.57em; }
</style>
