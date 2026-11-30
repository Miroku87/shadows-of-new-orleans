<script lang="ts">
    import type { Ability, AbilityLevel } from "$lib/types/ability";
    import type { PrivateCharacter } from "$lib/types/character";
    import type {
        AbilityPurchaseMode,
        AbilityPurchasePermissions,
        AbilityPurchaseEvent,
        AbilityPurchaseAction,
        AbilityValidationState
    } from "$lib/types/form";
    import {
        calculateAbilityCost,
        validateAbilityRequirements,
        characterAbilitiesToArray
    } from "$lib/utils/abilities";
    import AbilityListItem from "./ability_list_item.svelte";
    import AbilityDetails from "./ability_details.svelte";
    import ProgressBar from "$components/ui/progress_bar.svelte";

    interface Props {
        mode: AbilityPurchaseMode;
        character: PrivateCharacter;
        available_abilities: Ability[];
        available_points: number;
        max_points?: number;
        spent_points?: number;
        show_progress?: boolean;
        cost_override?: number;
        cost_unit?: string;
        search_enabled?: boolean;
        search_placeholder?: string;
        permissions: AbilityPurchasePermissions;
        max_height?: string;
        is_minimum_requirement?: boolean;
        onchange?: (event: AbilityPurchaseEvent) => void;
    }

    let {
        mode,
        character,
        available_abilities,
        available_points,
        max_points = 0,
        spent_points,
        show_progress = false,
        cost_override,
        cost_unit = "PX",
        search_enabled = true,
        search_placeholder = "Cerca abilità...",
        permissions,
        max_height,
        is_minimum_requirement = false,
        onchange
    }: Props = $props();

    let selected_ability: Ability | null = $state(null);
    let pending_changes: Record<
        string,
        {
            action: AbilityPurchaseAction;
            level?: AbilityLevel;
            px_delta: number;
            total_cost: number;
        }
    > = $state({});
    let search_filter = $state("");

    /**
     * Filters available abilities based on search input
     */
    const filtered_abilities = $derived(
        available_abilities.filter((ability) =>
            ability.name.toLowerCase().includes(search_filter.toLowerCase())
        )
    );

    /**
     * Gets the current level of an ability if owned by character
     */
    const getCurrentLevel = (ability_name: string): AbilityLevel | undefined => {
        const abilities_array = characterAbilitiesToArray(character.abilities);
        const owned = abilities_array.find((a) => a.name === ability_name);
        if (!owned || !owned.level) return undefined;

        // Map DB level (1, 2, 3) to AbilityLevel
        if (owned.level === 1) return "base";
        if (owned.level === 2) return "medium";
        if (owned.level === 3) return "expert";
        return undefined;
    };

    /**
     * Validates if an ability can be acquired
     */
    const getValidationState = (ability: Ability): AbilityValidationState => {
        // Get list of abilities that will be owned after pending changes
        const abilities_after_changes: Ability[] = [];
        const abilities_array = characterAbilitiesToArray(character.abilities);

        // Add currently owned abilities
        abilities_array.forEach((ca) => {
            const pending = pending_changes[ca.name];
            if (!pending || pending.action !== "remove") {
                const ability_def = available_abilities.find((a) => a.name === ca.name);
                if (ability_def) abilities_after_changes.push(ability_def);
            }
        });

        // Add pending additions
        Object.entries(pending_changes).forEach(([name, change]) => {
            if (change.action === "add") {
                const ability_def = available_abilities.find((a) => a.name === name);
                if (ability_def) abilities_after_changes.push(ability_def);
            }
        });

        return validateAbilityRequirements(ability, character, abilities_after_changes);
    };

    /**
     * Get the effective cost for an ability
     * Uses cost_override if provided, otherwise uses ability.cost for single_cost mode
     * or calculateAbilityCost(level) for tiered_cost mode
     */
    const getEffectiveCost = (ability: Ability, level?: AbilityLevel): number => {
        if (cost_override !== undefined) {
            return cost_override;
        }
        // In single_cost mode, ALWAYS use ability.cost (ignore level)
        if (mode === "single_cost") {
            return ability.cost;
        }
        // In tiered_cost mode, calculate based on level
        if (level) {
            return calculateAbilityCost(level);
        }
        // Fallback to ability.cost if no level provided
        return ability.cost;
    };

    /**
     * Handles ability action (add, remove, upgrade, downgrade)
     */
    const handleAction = (
        ability: Ability,
        action: AbilityPurchaseAction,
        level?: AbilityLevel
    ) => {
        const pending = pending_changes[ability.name];
        const current_level = getCurrentLevel(ability.name);

        // Save pending level before we delete it
        const pending_level = pending?.level;

        // Special case: if removing a pending ability
        if (action === "remove" && pending) {
            delete pending_changes[ability.name];
            // Notify parent
            if (onchange) {
                onchange({
                    ability,
                    action: "remove",
                    level: undefined,
                    px_delta: -pending.total_cost
                });
            }
            return;
        }

        // For upgrade/downgrade, DO NOT revert - we're modifying the pending change
        // For other actions, revert first
        if (pending && action !== "upgrade" && action !== "downgrade") {
            delete pending_changes[ability.name];
        }

        // Apply new action
        let px_delta = 0;

        switch (action) {
            case "add":
                const cost = getEffectiveCost(ability, level);
                // Skip points check for minimum requirements (flaws can exceed minimum)
                if (!is_minimum_requirement && available_points - cost < 0) return;
                px_delta = -cost;
                break;
            case "remove":
                // Use pending level if it exists, otherwise current_level
                const level_to_remove = pending_level ?? current_level;
                const refund = getEffectiveCost(ability, level_to_remove);
                px_delta = refund;
                break;
            case "upgrade":
                // Calculate incremental cost from pending level (if exists) or current level
                const from_level = pending_level ?? current_level;
                if (from_level && level) {
                    const cost_from = getEffectiveCost(ability, from_level);
                    const cost_to = getEffectiveCost(ability, level);
                    const cost = cost_to - cost_from;
                    // Skip points check for minimum requirements (flaws can exceed minimum)
                    if (!is_minimum_requirement && available_points - cost < 0) return;
                    px_delta = -cost;
                }
                break;
            case "downgrade":
                // Refund incremental cost from pending level (if exists) or current level
                const curr_level = pending_level ?? current_level;
                if (curr_level && level) {
                    const cost_curr = getEffectiveCost(ability, curr_level);
                    const cost_new = getEffectiveCost(ability, level);
                    const refund = cost_curr - cost_new;
                    px_delta = refund;
                }
                break;
        }

        // Calculate total_cost: existing total_cost + new px_delta
        const previous_total = pending?.total_cost ?? 0;
        const total_cost = previous_total + px_delta;

        // Store pending change (for UI only)
        pending_changes[ability.name] = { action, level, px_delta, total_cost };

        // Notify parent - parent will handle actual state changes
        if (onchange) {
            onchange({ ability, action, level, px_delta });
        }
    };

    /**
     * Handles ability selection for details view
     */
    const handleSelect = (ability: Ability) => {
        selected_ability = ability;
    };

    /**
     * Get progress bar color based on percentage
     */
    const getProgressColor = (
        value: number,
        max: number
    ): "success" | "warning" | "danger" | "secondary" => {
        if (max === 0) return "secondary";
        const percentage = (value / max) * 100;
        if (percentage >= 50) return "success";
        if (percentage >= 25) return "warning";
        return "danger";
    };

    /**
     * Calculate spent points and progress for minimum requirements
     */
    const calculated_spent_points = $derived(
        is_minimum_requirement
            ? (spent_points !== undefined ? spent_points : max_points - available_points)
            : 0
    );
    const progress_value = $derived(is_minimum_requirement ? calculated_spent_points : available_points);
    const progress_color = $derived(
        is_minimum_requirement
            ? (calculated_spent_points >= max_points ? "success" : "danger")
            : getProgressColor(available_points, max_points)
    );
    const label_type = $derived(is_minimum_requirement ? "value-min-required" : "value-max");
</script>

<div class="ability-purchase-container" style:--container-max-height={max_height || "none"}>
    {#if show_progress && max_points > 0}
        <div class="points-progress">
            <ProgressBar
                value={progress_value}
                max={max_points}
                label_type={label_type}
                color={progress_color}
                height="2.5rem"
                {cost_unit} />
        </div>
    {/if}

    <div class="ability-purchase">
        <div class="ability-list">
            {#if search_enabled}
                <div class="search-container">
                    <input
                        type="text"
                        class="form-control"
                        placeholder={search_placeholder}
                        bind:value={search_filter} />
                </div>
            {/if}
            <div class="list-container">
                {#each filtered_abilities as ability}
                    <AbilityListItem
                        {ability}
                        {mode}
                        {cost_override}
                        {cost_unit}
                        current_level={getCurrentLevel(ability.name)}
                        pending_level={pending_changes[ability.name]?.level}
                        validation_state={getValidationState(ability)}
                        {permissions}
                        is_selected={selected_ability?.name === ability.name}
                        onclick={() => handleSelect(ability)}
                        onaction={(action: AbilityPurchaseAction, level?: AbilityLevel) =>
                            handleAction(ability, action, level)} />
                {/each}
            </div>
        </div>

        <div class="ability-details">
            <AbilityDetails ability={selected_ability} {mode} {cost_override} {cost_unit} />
        </div>
    </div>
</div>

<style>
    .ability-purchase-container {
        display: flex;
        flex-direction: column;
        max-height: var(--container-max-height);
    }

    .points-progress {
        margin-bottom: 1rem;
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
        border-right: 1px solid var(--bs-border-color);
        padding-right: 1rem;
        min-height: 0;
    }

    .search-container {
        margin-bottom: 0.75rem;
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
            border-bottom: 1px solid var(--bs-border-color);
            padding-right: 0;
            padding-bottom: 1rem;
        }

        .ability-details {
            padding-left: 0;
            padding-top: 1rem;
        }
    }
</style>
