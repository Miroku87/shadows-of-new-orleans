<script lang="ts">
    import { Badge, Button } from "@sveltestrap/sveltestrap";
    import type { DiceRoll } from "$lib/types/chat";
    import { ROLE_ADMIN, ROLE_MASTER } from "$lib/types/character";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { SKILL_ABBREVIATIONS } from "$lib/utils/skills";
    import { ABILITY_LEVEL_LABELS } from "$lib/types/ability";
    import type { Location } from "$lib/types/locations";

    interface Props {
        dice_roll: DiceRoll;
        location: Location;
    }

    const { dice_roll, location }: Props = $props();

    let is_canceling = $state(false);

    let logged_character = $derived(characterManager.getCharacter());

    /**
     * Checks if the dice roll should be visible to the current user
     */
    const is_visible = $derived.by(() => {
        // If visible for players, everyone can see it
        if (dice_roll.visible_for_players) {
            return true;
        }

        // If not visible for players, only masters/admins can see it
        return logged_character?.role === ROLE_MASTER || logged_character?.role === ROLE_ADMIN;
    });

    /**
     * Checks if current roll is a critical success (natural 10 on d10 or natural 20 on d20)
     */
    const is_critical_success = $derived(
        (dice_roll.dice_sides === 10 && dice_roll.dice_roll_result === 10) ||
        (dice_roll.dice_sides === 20 && dice_roll.dice_roll_result === 20)
    );

    /**
     * Checks if current roll is a critical failure (natural 1 on d10 or d20)
     */
    const is_critical_failure = $derived(
        (dice_roll.dice_sides === 10 && dice_roll.dice_roll_result === 1) ||
        (dice_roll.dice_sides === 20 && dice_roll.dice_roll_result === 1)
    );

    /**
     * Checks if cancel button should be shown
     */
    const show_cancel_button = $derived(
        (logged_character?.role === ROLE_MASTER || logged_character?.role === ROLE_ADMIN) &&
            dice_roll.status === "valid"
    );

    /**
     * Gets CSS classes for the dice roll container
     */
    const dice_roll_classes = $derived.by(() => {
        const classes = ["dice-roll"];

        if (dice_roll.status === "canceled") {
            classes.push("canceled");
        } else if (is_critical_success) {
            classes.push("critical-success");
        } else if (is_critical_failure) {
            classes.push("critical-failure");
        }

        return classes.join(" ");
    });

    /**
     * Handles cancel button click
     */
    const handleCancel = async () => {
        if (is_canceling) {
            return;
        }

        is_canceling = true;

        try {
            const response = await fetch(
                `/api/chat/${location.id}/dice-rolls/${dice_roll.id}/cancel`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json"
                    }
                }
            );

            if (!response.ok) {
                const error_data = await response
                    .json()
                    .catch(() => ({ message: "Unknown error" }));
                console.error("Failed to cancel dice roll:", error_data);
                alert(
                    `Errore durante l'annullamento del tiro: ${error_data.message || "Errore sconosciuto"}`
                );
            }

            // SSE will update the UI automatically
        } catch (error) {
            console.error("Error canceling dice roll:", error);
            alert("Errore di rete durante l'annullamento del tiro");
        } finally {
            is_canceling = false;
        }
    };

    /**
     * Formats modifier for display
     */
    const formatModifier = (modifier: number): string => {
        return modifier >= 0 ? `+ ${modifier}` : `${modifier}`;
    };

    /**
     * Formats stat name for display (converts to uppercase abbreviations)
     */
    const formatStatName = (stat_name: string | null): string => {
        if (!stat_name) return "";
        return stat_name
            .split("/")
            .map((s) => SKILL_ABBREVIATIONS[s] || s.toUpperCase())
            .join("/");
    };

    /**
     * Gets ability level label in Italian
     */
    const getAbilityLevelLabel = (): string => {
        if (!dice_roll.ability?.level) return "";
        return ABILITY_LEVEL_LABELS[
            dice_roll.ability.level as import("$lib/types/ability").AbilityLevel
        ];
    };
</script>

{#if is_visible}
    <div class={dice_roll_classes}>
        <div class="d-flex justify-content-between align-items-center gap-2">
            <div class="dice-roll-content">
                {#if !dice_roll.visible_for_players}
                    <Badge color="danger" class="me-1">Privato</Badge>
                {/if}
                {#if dice_roll.ability}
                    <Badge color="primary" class="me-1">{dice_roll.ability.name}</Badge>
                {:else if dice_roll.ability_skill_name === 'percezione'}
                    <!-- Caso speciale: Percezione pseudo-abilità -->
                    <Badge color="primary" class="me-1">Percezione</Badge>
                {/if}

                <span class="dice-formula">
                    d{dice_roll.dice_sides}({dice_roll.dice_roll_result})<!--
				-->{#if dice_roll.ability_skill_modifier !== 0 && dice_roll.ability_skill_name}
                        {#if dice_roll.ability_skill_name === 'percezione'}
                            <!-- Per Percezione, mostra INT (è il modificatore di intelligence) -->
                            &nbsp;+ INT({dice_roll.ability_skill_modifier})
                        {:else}
                            &nbsp;+ {formatStatName(
                                dice_roll.ability_skill_name
                            )}({dice_roll.ability_skill_modifier})
                        {/if}
                    {/if}<!--
				-->{#if dice_roll.ability_level_modifier}&nbsp;+
                        {getAbilityLevelLabel()}({dice_roll.ability_level_modifier}){/if}<!--
				-->{#if dice_roll.extra_modifier !== 0}&nbsp;{formatModifier(
                            dice_roll.extra_modifier
                        )}{/if}<!--
                   --> =
                    <span class="dice-result-value">{dice_roll.total}</span>
                </span>

                {#if is_critical_success}
                    <Badge color="success" class="ms-2">Successo Critico!</Badge>
                {:else if is_critical_failure}
                    <Badge color="danger" class="ms-2">Fallimento Critico!</Badge>
                {/if}
            </div>

            {#if show_cancel_button}
                <!-- TODO: aggiungere funzione di ripristino -->
                <Button
                    color="danger"
                    size="sm"
                    outline
                    onclick={handleCancel}
                    disabled={is_canceling}>
                    {is_canceling ? "Annullamento..." : "Annulla"}
                </Button>
            {/if}
        </div>
    </div>
{/if}
