<script lang="ts">
    import { Button, Input, Spinner } from "@sveltestrap/sveltestrap";
    import { abilitiesManager } from "$lib/managers/abilities_manager.svelte";
    import type {
        Ability,
        AbilityType,
        AbilityUseType,
        AbilityDurationType,
        CreateAbilityPayload
    } from "$lib/types/ability";
    import { VALID_SKILL_KEYS } from "$lib/utils/skills";
    import { SKILL_LABELS } from "$lib/utils/skills";
    import { capitalize } from "$lib/utils/strings";

    interface Props {
        mode: "create" | "edit";
        ability?: Ability | null;
    }

    const { mode, ability = null }: Props = $props();

    const RACES = ["umano", "vampiro", "shifter", "gifted"] as const;
    const SUB_RACES = [
        "incubo",
        "succube",
        "ancestrale",
        "ascetico",
        "iena",
        "lupo",
        "pantera",
        "naga"
    ] as const;
    const ABILITY_TYPES: AbilityType[] = ["race_at_birth", "race", "common", "flaw"];
    const USE_TYPES: AbilityUseType[] = ["active", "passive"];
    const DURATION_TYPES: AbilityDurationType[] = ["combat", "real_time"];

    const TYPE_LABELS: Record<AbilityType, string> = {
        race_at_birth: "Alla nascita",
        race: "Razza",
        common: "Comune",
        flaw: "Sfiga"
    };

    const DURATION_TYPE_LABELS: Record<AbilityDurationType, string> = {
        combat: "Combattimento",
        real_time: "Tempo reale"
    };

    // Form state
    let name = $state(ability?.name ?? "");
    let type = $state<AbilityType>(ability?.type ?? "common");
    let use_type = $state<AbilityUseType>(ability?.use_type ?? "active");
    let description = $state(ability?.description ?? "");
    let cost = $state(ability?.cost ?? 0);
    let is_upgradable = $state(ability?.is_upgradable ?? false);
    let duration_turns = $state(ability?.duration?.turns ?? 0);
    let duration_hours = $state(ability?.duration?.hours ?? 0);
    let duration_type = $state<AbilityDurationType>(ability?.duration?.type ?? "combat");
    let selected_races = $state<string[]>(ability?.races ? [...ability.races] : []);
    let selected_sub_races = $state<string[]>(ability?.sub_races ? [...ability.sub_races] : []);
    let selected_skills = $state<string[]>(
        ability?.skills_modified ? [...ability.skills_modified] : []
    );

    // Requirements state
    let skill_requirements = $state<Array<{ skill: string; min_value: number }>>(
        ability?.requirements?.skills ? ability.requirements.skills.map((r) => ({ ...r })) : []
    );
    let ability_requirements = $state<Array<{ count: number; race: string }>>(
        parseAbilityRequirements(ability?.requirements?.abilities)
    );

    let is_submitting = $state(false);

    /** Whether skills_modified section should be visible */
    let show_skills_modified = $derived(
        type === "common" && is_upgradable && use_type === "active"
    );

    /**
     * Parse ability requirement strings like "4 vampiro abilities" into structured data
     */
    function parseAbilityRequirements(reqs?: string[]): Array<{ count: number; race: string }> {
        if (!reqs || reqs.length === 0) return [];

        return reqs.map((req) => {
            const parts = req.split(" ");
            const count = parseInt(parts[0]) || 1;
            const race = parts[1] || "vampiro";
            return { count, race };
        });
    }

    /** Add a new skill requirement row */
    const addSkillRequirement = () => {
        skill_requirements = [...skill_requirements, { skill: "strength", min_value: 1 }];
    };

    /** Remove a skill requirement row */
    const removeSkillRequirement = (index: number) => {
        skill_requirements = skill_requirements.filter((_, i) => i !== index);
    };

    /** Add a new ability requirement row */
    const addAbilityRequirement = () => {
        ability_requirements = [...ability_requirements, { count: 1, race: "vampiro" }];
    };

    /** Remove an ability requirement row */
    const removeAbilityRequirement = (index: number) => {
        ability_requirements = ability_requirements.filter((_, i) => i !== index);
    };

    /** Toggle a race checkbox */
    const toggleRace = (race: string) => {
        if (selected_races.includes(race)) {
            selected_races = selected_races.filter((r) => r !== race);
        } else {
            selected_races = [...selected_races, race];
        }
    };

    /** Toggle a sub-race checkbox */
    const toggleSubRace = (sub_race: string) => {
        if (selected_sub_races.includes(sub_race)) {
            selected_sub_races = selected_sub_races.filter((sr) => sr !== sub_race);
        } else {
            selected_sub_races = [...selected_sub_races, sub_race];
        }
    };

    /** Toggle a skill checkbox */
    const toggleSkill = (skill: string) => {
        if (selected_skills.includes(skill)) {
            selected_skills = selected_skills.filter((s) => s !== skill);
        } else {
            selected_skills = [...selected_skills, skill];
        }
    };

    /** Build the payload from form state */
    const buildPayload = (): CreateAbilityPayload => {
        const payload: CreateAbilityPayload = {
            name: name.trim(),
            type,
            use_type,
            description: description.trim(),
            cost,
            is_upgradable,
            races: selected_races,
            sub_races: selected_sub_races,
            skills_modified: show_skills_modified ? selected_skills : [],
            duration_turns,
            duration_hours,
            duration_type
        };

        // Build requirements
        const has_skill_reqs = skill_requirements.length > 0;
        const has_ability_reqs = ability_requirements.length > 0;

        if (has_skill_reqs || has_ability_reqs) {
            payload.requirements = {};
            if (has_skill_reqs) {
                payload.requirements.skills = skill_requirements;
            }
            if (has_ability_reqs) {
                payload.requirements.abilities = ability_requirements.map(
                    (r) => `${r.count} ${r.race} abilities`
                );
            }
        }

        return payload;
    };

    /** Handle form submission */
    const handleSubmit = async () => {
        is_submitting = true;

        const payload = buildPayload();

        if (mode === "create") {
            await abilitiesManager.createAbility(payload);
        } else if (ability) {
            await abilitiesManager.updateAbility(ability.id, payload);
        }

        is_submitting = false;
    };
</script>

<form
    class="ability-form"
    onsubmit={(e) => {
        e.preventDefault();
        handleSubmit();
    }}>
    <!-- Base info section -->
    <fieldset class="form-section">
        <legend>Informazioni base</legend>

        <div class="form-group">
            <label for="ability-name">Nome</label>
            <Input id="ability-name" type="text" bind:value={name} required maxlength={255} />
        </div>

        <div class="form-row">
            <div class="form-group">
                <label for="ability-type">Tipo</label>
                <select id="ability-type" class="form-select" bind:value={type}>
                    {#each ABILITY_TYPES as t}
                        <option value={t}>{TYPE_LABELS[t]}</option>
                    {/each}
                </select>
            </div>

            <div class="form-group">
                <label for="ability-use-type">Utilizzo</label>
                <select id="ability-use-type" class="form-select" bind:value={use_type}>
                    {#each USE_TYPES as ut}
                        <option value={ut}>{ut === "active" ? "Attiva" : "Passiva"}</option>
                    {/each}
                </select>
            </div>

            <div class="form-group">
                <label for="ability-cost">Costo</label>
                <Input id="ability-cost" type="number" bind:value={cost} min={0} />
            </div>
        </div>

        <div class="form-group">
            <label for="ability-description">Descrizione</label>
            <textarea
                id="ability-description"
                class="form-control"
                bind:value={description}
                rows={4}
                required>
            </textarea>
        </div>

        <div class="form-check">
            <input
                id="ability-upgradable"
                class="form-check-input"
                type="checkbox"
                bind:checked={is_upgradable} />
            <label class="form-check-label" for="ability-upgradable">
                Potenziabile (livelli base/medio/esperto)
            </label>
        </div>
    </fieldset>

    <!-- Duration section -->
    <fieldset class="form-section">
        <legend>Durata</legend>
        <div class="form-row">
            <div class="form-group">
                <label for="ability-duration-turns">Turni</label>
                <Input
                    id="ability-duration-turns"
                    type="number"
                    bind:value={duration_turns}
                    min={0} />
            </div>
            <div class="form-group">
                <label for="ability-duration-hours">Ore</label>
                <Input
                    id="ability-duration-hours"
                    type="number"
                    bind:value={duration_hours}
                    min={0} />
            </div>
            <div class="form-group">
                <label for="ability-duration-type">Tipo durata</label>
                <select id="ability-duration-type" class="form-select" bind:value={duration_type}>
                    {#each DURATION_TYPES as dt}
                        <option value={dt}>{DURATION_TYPE_LABELS[dt]}</option>
                    {/each}
                </select>
            </div>
        </div>
    </fieldset>

    <!-- Races section -->
    <fieldset class="form-section">
        <legend>Razze compatibili</legend>
        <div class="checkbox-group">
            {#each RACES as race}
                <div class="form-check form-check-inline">
                    <input
                        id="race-{race}"
                        class="form-check-input"
                        type="checkbox"
                        checked={selected_races.includes(race)}
                        onchange={() => toggleRace(race)} />
                    <label class="form-check-label" for="race-{race}">{capitalize(race)}</label>
                </div>
            {/each}
        </div>
    </fieldset>

    <!-- Sub-races section -->
    {#if selected_races.length > 0}
        <fieldset class="form-section">
            <legend>Sottorazze compatibili</legend>
            <div class="checkbox-group">
                {#each SUB_RACES as sub_race}
                    <div class="form-check form-check-inline">
                        <input
                            id="subrace-{sub_race}"
                            class="form-check-input"
                            type="checkbox"
                            checked={selected_sub_races.includes(sub_race)}
                            onchange={() => toggleSubRace(sub_race)} />
                        <label class="form-check-label" for="subrace-{sub_race}">
                            {capitalize(sub_race)}
                        </label>
                    </div>
                {/each}
            </div>
        </fieldset>
    {/if}

    <!-- Skills modified section (only for common + upgradable + active) -->
    {#if show_skills_modified}
        <fieldset class="form-section">
            <legend>Skill modificate</legend>
            <div class="checkbox-group">
                {#each VALID_SKILL_KEYS as skill}
                    <div class="form-check form-check-inline">
                        <input
                            id="skill-{skill}"
                            class="form-check-input"
                            type="checkbox"
                            checked={selected_skills.includes(skill)}
                            onchange={() => toggleSkill(skill)} />
                        <label class="form-check-label" for="skill-{skill}">
                            {capitalize(SKILL_LABELS[skill])} ({skill})
                        </label>
                    </div>
                {/each}
            </div>
        </fieldset>
    {/if}

    <!-- Skill requirements section -->
    <fieldset class="form-section">
        <legend>Requisiti skill</legend>
        {#each skill_requirements as req, index}
            <div class="requirement-row">
                <select class="form-select" bind:value={req.skill}>
                    {#each VALID_SKILL_KEYS as skill}
                        <option value={skill}>{capitalize(SKILL_LABELS[skill])}</option>
                    {/each}
                </select>
                <Input
                    type="number"
                    bind:value={req.min_value}
                    min={1}
                    placeholder="Valore minimo" />
                <Button
                    color="outline-danger"
                    size="sm"
                    type="button"
                    onclick={() => removeSkillRequirement(index)}>
                    X
                </Button>
            </div>
        {/each}
        <Button color="outline-secondary" size="sm" type="button" onclick={addSkillRequirement}>
            + Aggiungi requisito skill
        </Button>
    </fieldset>

    <!-- Ability requirements section (structured) -->
    <fieldset class="form-section">
        <legend>Requisiti abilita</legend>
        {#each ability_requirements as req, index}
            <div class="requirement-row">
                <Input
                    type="number"
                    bind:value={req.count}
                    min={1}
                    class="count-input"
                    aria-label="Numero abilita richieste" />
                <select class="form-select" bind:value={req.race}>
                    {#each RACES as race}
                        <option value={race}>{capitalize(race)}</option>
                    {/each}
                </select>
                <span class="requirement-label">abilities</span>
                <Button
                    color="outline-danger"
                    size="sm"
                    type="button"
                    onclick={() => removeAbilityRequirement(index)}>
                    X
                </Button>
            </div>
        {/each}
        <Button color="outline-secondary" size="sm" type="button" onclick={addAbilityRequirement}>
            + Aggiungi requisito abilita
        </Button>
    </fieldset>

    <!-- Actions -->
    <div class="form-actions">
        <Button color="secondary" type="button" onclick={() => abilitiesManager.showList()}>
            Annulla
        </Button>
        <Button color="primary" type="submit" disabled={is_submitting}>
            {#if is_submitting}
                <Spinner size="sm" />
            {:else}
                {mode === "create" ? "Crea" : "Salva"}
            {/if}
        </Button>
    </div>
</form>

<style>
    .ability-form {
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
    }

    .form-section {
        border: 1px solid var(--bs-border-color);
        border-radius: 0.375rem;
        padding: 1rem;
    }

    .form-section legend {
        font-size: 0.95rem;
        font-weight: 600;
        padding: 0 0.5rem;
        width: auto;
        float: none;
    }

    .form-group {
        margin-bottom: 0.75rem;
    }

    .form-group label {
        display: block;
        margin-bottom: 0.25rem;
        font-weight: 500;
        font-size: 0.875rem;
    }

    .form-row {
        display: flex;
        gap: 1rem;
        flex-wrap: wrap;
    }

    .form-row .form-group {
        flex: 1;
        min-width: 150px;
    }

    .checkbox-group {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
    }

    .requirement-row {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin-bottom: 0.5rem;
    }

    .requirement-row :global(.count-input) {
        max-width: 80px;
    }

    .requirement-row .form-select {
        max-width: 200px;
    }

    .requirement-label {
        font-size: 0.875rem;
        color: var(--bs-secondary);
        white-space: nowrap;
    }

    .form-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
        padding-top: 0.5rem;
        border-top: 1px solid var(--bs-border-color);
    }
</style>
