<script lang="ts">
    import {
        ABILITY_LEVEL_COLORS,
        ABILITY_LEVEL_LABELS,
        type Ability,
        type AbilityLevel
    } from "$lib/types/ability";
    import { capitalize } from "$lib/utils/strings";
    import { Badge } from "@sveltestrap/sveltestrap";
    import AbilityDetails from "./ability_details.svelte";

    interface Props {
        abilities: Ability[];
        max_height?: string;
        already_selected?: boolean;
        onselected?: (ability: Ability) => void;
    }

    let { abilities, max_height, already_selected = true, onselected }: Props = $props();

    let selected_ability: Ability | null = $derived(
        already_selected && abilities.length > 0 ? abilities[0] : null
    );

    /**
     * Handles ability selection for details view
     */
    const handleSelect = (ability: Ability) => {
        selected_ability = ability;
        onselected?.(ability);
    };
</script>

<div class="abilities-readonly-container" style:--container-max-height={max_height || "none"}>
    <div class="ability-purchase">
        <div class="ability-list">
            <div class="list-container">
                {#each abilities as ability}
                    <button
                        class="ability-item"
                        class:selected={selected_ability?.id === ability.id &&
                            selected_ability?.name === ability.name}
                        onclick={() => handleSelect(ability)}>
                        {capitalize(ability.name)}
                        {#if ability.is_upgradable}
                            <Badge
                                color={ABILITY_LEVEL_COLORS[(ability.level || 1) as AbilityLevel]}>
                                {ABILITY_LEVEL_LABELS[(ability.level || 1) as AbilityLevel]}
                            </Badge>
                        {/if}
                    </button>
                {/each}
            </div>
        </div>

        <div class="ability-details">
            <AbilityDetails ability={selected_ability} mode="readonly" />
        </div>
    </div>
</div>

<style>
    .abilities-readonly-container {
        display: flex;
        flex-direction: column;
        max-height: var(--container-max-height);
    }

    .ability-purchase {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1rem;
        flex: 1;
        min-height: 0;
    }

    .ability-list {
        display: flex;
        flex-direction: column;
        border-right: var(--stroke-hairline) solid var(--line);
        padding-right: 1rem;
        min-height: 0;
    }

    .ability-item {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-2);
        justify-content: space-between;
        align-items: center;
        padding: 0.75rem;
        border: var(--stroke-hairline) solid var(--line);
        border-radius: var(--radius-sm);
        background: var(--surface-raised);
        cursor: pointer;
        transition: all 0.2s ease;
        text-align: left;
        width: 100%;
    }

    /* States change the edge, never the fill, as in ability_list_item. */
    .ability-item:hover {
        border-color: var(--line-strong);
    }

    .ability-item.selected {
        border-color: var(--gold);
        box-shadow: var(--shadow-glow);
    }

    .list-container {
        flex: 1;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        min-height: 0;
    }

    .ability-details {
        padding-left: 1rem;
        overflow-y: auto;
        min-height: 0;
    }

    @media (max-width: 768px) {
        .ability-purchase {
            grid-template-columns: 1fr;
            grid-template-rows: auto 1fr;
        }

        .ability-list {
            border-right: none;
            border-bottom: var(--stroke-hairline) solid var(--line);
            padding-right: 0;
            padding-bottom: 1rem;
        }

        .ability-details {
            padding-left: 0;
            padding-top: 1rem;
        }
    }
</style>
