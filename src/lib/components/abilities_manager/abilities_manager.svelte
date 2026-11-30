<script lang="ts">
    import { ModalHeader, ModalBody } from '@sveltestrap/sveltestrap';
    import { abilitiesManager } from '$lib/managers/abilities_manager.svelte';
    import { modalsManager } from '$lib/managers/modals_manager.svelte';
    import type { ModalContext } from '$lib/types/view';
    import { onMount, onDestroy } from 'svelte';
    import AbilityList from './ability_list.svelte';
    import AbilityForm from './ability_form.svelte';

    interface Props {
        modal_context: ModalContext;
    }

    const { modal_context }: Props = $props();

    let current_view = $derived(abilitiesManager.current_view);

    /** Close the modal */
    const handleClose = () => {
        abilitiesManager.reset();
        modalsManager.closeModal('abilities_manager');
    };

    /** Get the title based on current view */
    const title = $derived.by(() => {
        switch (current_view) {
            case 'create': return 'Crea Abilita';
            case 'edit': return 'Modifica Abilita';
            default: return 'Gestione Abilita';
        }
    });

    onMount(() => {
        abilitiesManager.fetchAbilities();
    });

    onDestroy(() => {
        abilitiesManager.reset();
    });
</script>

<ModalHeader toggle={handleClose}>
    {#if current_view !== 'list'}
        <button class="back-btn" onclick={() => abilitiesManager.showList()} aria-label="Torna alla lista">
            ←
        </button>
    {/if}
    {title}
</ModalHeader>
<ModalBody>
    {#if current_view === 'list'}
        <AbilityList />
    {:else if current_view === 'create'}
        <AbilityForm mode="create" />
    {:else if current_view === 'edit'}
        <AbilityForm mode="edit" ability={abilitiesManager.selected_ability} />
    {/if}
</ModalBody>

<style>
    .back-btn {
        background: none;
        border: none;
        font-size: 1.2rem;
        cursor: pointer;
        padding: 0 0.5rem 0 0;
        color: var(--bs-body-color);
    }

    .back-btn:hover {
        color: var(--bs-primary);
    }
</style>
