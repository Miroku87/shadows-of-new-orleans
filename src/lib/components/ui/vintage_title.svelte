<script lang="ts">
    import type { TitleLevel } from "$lib/types/ornaments";

    interface Props {
        text: string;
        level?: TitleLevel;
        hero?: boolean;
    }

    const { text, level = 1, hero = false }: Props = $props();
</script>

<!-- Display title in Troemys Deco over a hatched shadow, like the logo; place and page names only -->
<svelte:element this={`h${level}`} class={["sono-title", { "sono-title--hero": hero }]}>
    <span class="sono-title__shadow" aria-hidden="true">{text}</span>
    <span class="sono-title__text">{text}</span>
</svelte:element>

<style>
    .sono-title {
        position: relative;
        display: inline-block;
        margin: 0;
        font-family: var(--font-display);
        font-weight: 400;
        font-size: 48px;
        line-height: 1.05;
        color: var(--ink);
    }

    .sono-title--hero {
        font-size: 72px;
        line-height: 0.95;
    }

    .sono-title__text {
        position: relative;
        z-index: 1;
    }

    /* The old frontend's diagonal hatch, clipped to the letters and offset down-right. */
    .sono-title__shadow {
        position: absolute;
        inset: 0;
        transform: translate(0.05em, 0.06em);
        background-image: url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAACXBIWXMAAAsSAAALEgHS3X78AAAAQklEQVQYlY3QuxEAIAhEwdd/FXR6JuiM/DS4iIUBAOQxScQA5vUDX/h0zDiMb3G1S4m7xROerrxwgh3m4387X8/WAqwPv81/LVl3AAAAAElFTkSuQmCC");
        background-size: 4px;
        background-clip: text;
        color: transparent;
        opacity: 0.6;
        font-weight: bold;
    }
</style>
