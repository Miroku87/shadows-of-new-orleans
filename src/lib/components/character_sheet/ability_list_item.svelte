<script lang="ts">
    import { ABILITY_LEVEL_LABELS, type Ability, type AbilityLevel } from "$lib/types/ability";
    import type {
        AbilityPurchaseMode,
        AbilityPurchasePermissions,
        AbilityPurchaseAction,
        AbilityValidationState
    } from "$lib/types/form";
    import {
        Badge,
        Button,
        Dropdown,
        DropdownItem,
        DropdownMenu,
        DropdownToggle
    } from "@sveltestrap/sveltestrap";
    import { calculateAbilityCost } from "$lib/utils/abilities";
    import { capitalize } from "$lib/utils/strings";

    interface Props {
        ability: Ability;
        mode: AbilityPurchaseMode;
        cost_override?: number;
        cost_unit: string;
        current_level?: AbilityLevel;
        pending_level?: AbilityLevel;
        validation_state: AbilityValidationState;
        permissions: AbilityPurchasePermissions;
        is_selected: boolean;
        onclick: () => void;
        onaction: (action: AbilityPurchaseAction, level?: AbilityLevel) => void;
    }

    let {
        ability,
        mode,
        cost_override,
        cost_unit,
        current_level,
        pending_level,
        validation_state,
        permissions,
        is_selected,
        onclick,
        onaction
    }: Props = $props();

    let dropdown_open = $state(false);

    // Check if ability is owned (either current or pending)
    const effective_level = $derived(pending_level ?? current_level);
    const is_owned = $derived(effective_level !== undefined);

    /**
     * Evaluates a permission (boolean or function)
     */
    const evaluatePermission = (permission: boolean | ((ability: Ability) => boolean)): boolean => {
        if (typeof permission === 'function') {
            return permission(ability);
        }
        return permission;
    };

    const can_add = $derived(evaluatePermission(permissions.can_add));
    const can_remove = $derived(evaluatePermission(permissions.can_remove));
    const can_upgrade = $derived(
        is_owned && effective_level !== "expert" && evaluatePermission(permissions.can_upgrade)
    );
    const can_downgrade = $derived(
        is_owned && effective_level !== "base" && evaluatePermission(permissions.can_downgrade)
    );
    const show_actions = $derived(mode !== "readonly");
    const display_cost_unit = $derived(cost_unit !== "" ? ` ${cost_unit}` : "");

    /**
     * Get the display cost for an ability
     * Uses cost_override if provided, otherwise ability.cost
     */
    const getDisplayCost = (): number => {
        return cost_override !== undefined ? cost_override : ability.cost;
    };

    /**
     * Get the cost for a specific level
     * Uses cost_override if provided, otherwise calculateAbilityCost
     */
    const getCostForLevel = (level: AbilityLevel): number => {
        return cost_override !== undefined ? cost_override : calculateAbilityCost(level);
    };

    /**
     * Gets the next level for upgrade
     */
    const getNextLevel = (level?: AbilityLevel): AbilityLevel | null => {
        if (level === "base") return "medium";
        if (level === "medium") return "expert";
        return null;
    };

    /**
     * Gets the previous level for downgrade
     */
    const getPreviousLevel = (level?: AbilityLevel): AbilityLevel | null => {
        if (level === "expert") return "medium";
        if (level === "medium") return "base";
        return null;
    };

    /**
     * Handles action button click
     */
    const handleActionClick = (
        e: MouseEvent,
        action: AbilityPurchaseAction,
        level?: AbilityLevel
    ) => {
        e.stopPropagation();
        onaction(action, level);
    };

    /**
     * Handles dropdown item click
     */
    const handleDropdownClick = (e: MouseEvent, level: AbilityLevel) => {
        e.stopPropagation();
        onaction("add", level);
        dropdown_open = false;
    };
</script>

<div
    class="ability-item"
    class:selected={is_selected}
    class:owned={is_owned}
    role="button"
    tabindex="0"
    {onclick}
    onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onclick();
        }
    }}
    title={validation_state.reason || ""}>
    <div class="ability-info">
        <span class="ability-name">{capitalize(ability.name)}</span>
        {#if is_owned && effective_level && ability.is_upgradable}
            <Badge color="info">{ABILITY_LEVEL_LABELS[effective_level]}</Badge>
        {/if}
    </div>
    <div class="ability-actions">
        {#if show_actions}
            <!-- Single cost mode -->
            {#if mode === "single_cost"}
                {#if is_owned}
                    {#if can_remove}
                        <Button
                            size="sm"
                            color="danger"
                            onclick={(e) => handleActionClick(e, "remove")}>
                            Togli
                        </Button>
                    {/if}
                {:else}
                    <Button
                        size="sm"
                        color={!validation_state.is_valid || !can_add
                            ? "secondary"
                            : "primary"}
                        disabled={!validation_state.is_valid || !can_add}
                        onclick={(e) => handleActionClick(e, "add", "base")}>
                        Prendi ({getDisplayCost()}{display_cost_unit})
                    </Button>
                {/if}
            {/if}

            <!-- Tiered cost mode -->
            {#if mode === "tiered_cost"}
                {#if is_owned}
                    <!-- Show upgrade/downgrade/remove buttons -->
                    <div class="action-buttons">
                        <Button
                            size="sm"
                            color={can_upgrade ? "success" : "secondary"}
                            disabled={!can_upgrade}
                            onclick={(e) => {
                                const next_level = getNextLevel(effective_level);
                                if (next_level) handleActionClick(e, "upgrade", next_level);
                            }}>
                            Potenzia
                        </Button>
                        <Button
                            size="sm"
                            color={can_downgrade ? "warning" : "secondary"}
                            disabled={!can_downgrade}
                            onclick={(e) => {
                                const prev_level = getPreviousLevel(effective_level);
                                if (prev_level) handleActionClick(e, "downgrade", prev_level);
                            }}>
                            Degrada
                        </Button>
                        {#if can_remove}
                            <Button
                                size="sm"
                                color="danger"
                                onclick={(e) => handleActionClick(e, "remove")}>
                                Togli
                            </Button>
                        {/if}
                    </div>
                {:else}
                    <!-- Show dropdown for level selection -->
                    <Dropdown
                        isOpen={dropdown_open}
                        toggle={() => (dropdown_open = !dropdown_open)}>
                        <DropdownToggle
                            color="primary"
                            size="sm"
                            caret
                            disabled={!validation_state.is_valid || !can_add}>
                            Prendi
                        </DropdownToggle>
                        <DropdownMenu>
                            <DropdownItem onclick={(e) => handleDropdownClick(e, "base")}>
                                Base ({getCostForLevel("base")}
                                {cost_unit})
                            </DropdownItem>
                            <DropdownItem onclick={(e) => handleDropdownClick(e, "medium")}>
                                Medio ({getCostForLevel("medium")}
                                {cost_unit})
                            </DropdownItem>
                            <DropdownItem onclick={(e) => handleDropdownClick(e, "expert")}>
                                Esperto ({getCostForLevel("expert")}
                                {cost_unit})
                            </DropdownItem>
                        </DropdownMenu>
                    </Dropdown>
                {/if}
            {/if}
        {/if}
    </div>
</div>

<style>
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

    /* States change the edge, never the fill: the gold ribbons inside use gold-tint themselves. */
    .ability-item:hover {
        border-color: var(--line-strong);
    }

    .ability-item.selected {
        border-color: var(--gold);
        box-shadow: var(--shadow-glow);
    }

    .ability-item.owned {
        background: var(--verdigris-tint);
    }

    .ability-item.owned.selected {
        border-color: var(--verdigris);
    }

    .ability-info {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex: 1;
    }

    .ability-name {
        font-weight: 500;
    }

    .ability-actions {
        display: flex;
        gap: 0.25rem;
    }

    .action-buttons {
        display: flex;
        gap: 0.25rem;
    }
</style>
