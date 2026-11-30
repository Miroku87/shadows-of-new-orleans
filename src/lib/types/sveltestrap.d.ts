import type { SvelteComponent } from 'svelte';

declare module '@sveltestrap/sveltestrap' {
    export class TabContent extends SvelteComponent<{
        vertical?: boolean;
        pills?: boolean;
        active?: boolean;
        class?: string;
    }> { }
}
