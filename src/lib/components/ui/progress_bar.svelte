<script lang="ts">
    import { Progress, type Color } from "@sveltestrap/sveltestrap";

    type LabelType = "none" | "percentage" | "value" | "value-max" | "value-min-required";

    interface Props {
        value: number;
        max: number;
        label_type: LabelType;
        class?: string;
        color?: Color;
        height?: string;
        cost_unit?: string;
    }

    let {
        value,
        max,
        label_type,
        class: extraClasses,
        color = "primary",
        height = "2rem",
        cost_unit
    }: Props = $props();

    /**
     * Calculate percentage
     */
    const percentage = $derived(Math.round((value / max) * 100));

    /**
     * Generate label text based on label_type
     */
    const label_text = $derived.by(() => {
        let text: string;
        switch (label_type) {
            case "none":
                text = "";
                break;
            case "percentage":
                text = `${percentage}%`;
                break;
            case "value":
                text = cost_unit ? `${value} ${cost_unit}` : `${value}`;
                break;
            case "value-max":
                text = cost_unit ? `${value} / ${max} ${cost_unit}` : `${value} / ${max}`;
                break;
            case "value-min-required":
                text = cost_unit ? `${value} ${cost_unit} (minimo richiesto: ${max})` : `${value} (minimo richiesto: ${max})`;
                break;
        }
        return text;
    });
</script>

<div class="progress-container {extraClasses}" style:--progress-height={height}>
    <Progress value={percentage} {color} />
    {#if label_text}
        <div class="progress-label">{label_text}</div>
    {/if}
</div>

<style>
    .progress-container {
        position: relative;
        width: 100%;
        height: var(--progress-height);
    }

    .progress-container :global(.progress) {
        height: var(--progress-height);
    }

    .progress-label {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        color: var(--ink);
        font-family: var(--font-ui);
        font-size: 0.9rem;
        font-variant-numeric: tabular-nums;
        text-shadow: 0 1px 2px var(--ground-deep), 0 0 4px var(--ground-deep);
        pointer-events: none;
        white-space: nowrap;
    }
</style>
