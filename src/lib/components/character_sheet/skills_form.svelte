<script lang="ts">
    import ProgressBar from "$components/ui/progress_bar.svelte";
    import {
        INIT_SKILLS_VALUE,
        MAX_SKILLS_VALUE,
        MIN_SKILL_VALUE,
        MIN_SPARK_VALUE,
        SKILL_EDIT_COST
    } from "$config/character";
    import type { PrivateCharacter, SkillsSet, SkillsConfig } from "$lib/types/character";
    import { FormGroup, Input, InputGroup } from "@sveltestrap/sveltestrap";

    interface Props {
        max_points: number;
        character_info?: PrivateCharacter;
        is_creation?: boolean;
        disabled?: boolean;
        show_progress?: boolean;
        enable_decrease?: boolean;
        onchange?: (skill_name: keyof SkillsSet, new_value: number) => void;
    }

    const {
        max_points,
        character_info = $bindable(),
        is_creation = false,
        disabled = false,
        show_progress = true,
        enable_decrease = false,
        onchange
    }: Props = $props();

    let delta_multiplier: number = $derived(is_creation ? 1 : SKILL_EDIT_COST);

    /**
     * Snapshot of initial skills values when component loads
     * Used to prevent players from decreasing skills in post-approval
     */
    let initial_skills: SkillsConfig | null = $state(null);

    // Save initial snapshot when component loads
    $effect(() => {
        if (!character_info || initial_skills !== null) return;
        initial_skills = {
            strength: character_info.skills_set.strength.value,
            dexterity: character_info.skills_set.dexterity.value,
            constitution: character_info.skills_set.constitution.value,
            intelligence: character_info.skills_set.intelligence.value,
            temperament: character_info.skills_set.temperament.value,
            charisma: character_info.skills_set.charisma.value,
            spark: character_info.skills_set.spark.value
        };
    });

    /**
     * Calculate available points based on mode
     * In creation mode: calculate based on skills spent
     * In post-approval mode: use max_points directly (comes from manager)
     */
    let available_points = $derived.by(() => {
        if (!character_info) return max_points;

        if (is_creation) {
            let complete_delta = 0;
            Object.entries(character_info.skills_set).forEach(([skill, skill_data]) => {
                const init_value =
                    INIT_SKILLS_VALUE[character_info.race!][skill as keyof SkillsSet];
                const delta = skill_data.value - init_value;
                complete_delta += delta * delta_multiplier;
            });
            return max_points - complete_delta;
        } else {
            // In post-approval, max_points comes from manager and is already calculated
            return max_points;
        }
    });

    /**
     * Calculate the minimum value for a specific skill input
     */
    const getMinValue = (skill_name: keyof SkillsSet): number => {
        if (!character_info) return 0;

        // In creation mode, use absolute minimums
        if (is_creation) {
            return skill_name === "spark" ? MIN_SPARK_VALUE : MIN_SKILL_VALUE;
        }

        // In post-approval mode
        if (enable_decrease) {
            // Master/Admin can decrease to absolute minimum
            return skill_name === "spark" ? MIN_SPARK_VALUE : MIN_SKILL_VALUE;
        } else {
            // Players cannot decrease at all - minimum is current initial snapshot value
            return initial_skills
                ? initial_skills[skill_name]
                : character_info.skills_set[skill_name].value;
        }
    };

    /**
     * Calculate the maximum value for a specific skill input
     */
    const getMaxValue = (skill_name: keyof SkillsSet): number => {
        if (!character_info) return 0;
        const current_value = character_info.skills_set[skill_name].value;
        const max_skill_value = MAX_SKILLS_VALUE[character_info.race!][skill_name];

        if (is_creation) {
            // In creation, limit by available points
            return Math.min(current_value + available_points, max_skill_value);
        } else {
            // In post-approval
            if (enable_decrease) {
                // Master/Admin can increase to race maximum freely (no XP limit)
                return max_skill_value;
            } else {
                // Players are limited by XP available
                const xp_can_buy = Math.floor(available_points / SKILL_EDIT_COST);
                return Math.min(current_value + xp_can_buy, max_skill_value);
            }
        }
    };

    /**
     * Handles skill value change
     */
    const handleSkillChange = (skill_name: keyof SkillsSet, value: number): void => {
        if (!character_info) return;

        const min_value = getMinValue(skill_name);
        const max_value = getMaxValue(skill_name);

        // Clamp value between min and max
        let clamped_value = value;
        if (value < min_value) {
            clamped_value = min_value;
        } else if (value > max_value) {
            clamped_value = max_value;
        }

        // In creation mode or when no callback provided, modify directly (binding)
        if (is_creation || !onchange) {
            character_info.skills_set[skill_name].value = clamped_value;
            character_info.skills_set[skill_name].total = character_info.skills_set[skill_name].value + character_info.skills_set[skill_name].bonus;
        } else {
            // In post-approval mode with callback, notify parent
            if (clamped_value !== character_info.skills_set[skill_name].value) {
                onchange(skill_name, clamped_value);
            }
        }
    };
</script>

{#if character_info}
    {#if show_progress}
        <ProgressBar
            label_type="value-max"
            class="mb-3"
            max={max_points}
            value={available_points} />
    {/if}
    <InputGroup>
        <FormGroup floating label="Costituzione">
            <Input
                type="number"
                value={character_info.skills_set.constitution.value}
                min={getMinValue("constitution")}
                max={getMaxValue("constitution")}
                {disabled}
                oninput={(e) => handleSkillChange("constitution", Number(e.currentTarget.value))} />
        </FormGroup>
        <FormGroup floating label="Intelligenza">
            <Input
                type="number"
                value={character_info.skills_set.intelligence.value}
                min={getMinValue("intelligence")}
                max={getMaxValue("intelligence")}
                {disabled}
                oninput={(e) => handleSkillChange("intelligence", Number(e.currentTarget.value))} />
        </FormGroup>
        <FormGroup floating label="Tempra">
            <Input
                type="number"
                value={character_info.skills_set.temperament.value}
                min={getMinValue("temperament")}
                max={getMaxValue("temperament")}
                {disabled}
                oninput={(e) => handleSkillChange("temperament", Number(e.currentTarget.value))} />
        </FormGroup>
    </InputGroup>
    <InputGroup>
        <FormGroup floating label="Forza">
            <Input
                type="number"
                value={character_info.skills_set.strength.value}
                min={getMinValue("strength")}
                max={getMaxValue("strength")}
                {disabled}
                oninput={(e) => handleSkillChange("strength", Number(e.currentTarget.value))} />
        </FormGroup>
        <FormGroup floating label="Destrezza">
            <Input
                type="number"
                value={character_info.skills_set.dexterity.value}
                min={getMinValue("dexterity")}
                max={getMaxValue("dexterity")}
                {disabled}
                oninput={(e) => handleSkillChange("dexterity", Number(e.currentTarget.value))} />
        </FormGroup>
        <FormGroup floating label="Carisma">
            <Input
                type="number"
                value={character_info.skills_set.charisma.value}
                min={getMinValue("charisma")}
                max={getMaxValue("charisma")}
                {disabled}
                oninput={(e) => handleSkillChange("charisma", Number(e.currentTarget.value))} />
        </FormGroup>
        <FormGroup floating label="Scintilla">
            <Input
                type="number"
                value={character_info.skills_set.spark.value}
                min={getMinValue("spark")}
                max={getMaxValue("spark")}
                {disabled}
                oninput={(e) => handleSkillChange("spark", Number(e.currentTarget.value))} />
        </FormGroup>
    </InputGroup>
{/if}
