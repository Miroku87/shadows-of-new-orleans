import type { Ability, AbilityLevel } from "$lib/types/ability";
import type { PrivateCharacter, SkillsSet } from "$lib/types/character";
import type { AbilityPurchaseEvent } from "$lib/types/form";
import {
    POINTS_TO_SPEND_SKILLS,
    POINTS_TO_SPEND_ABILITIES,
    MIN_POINTS_TO_SPEND_FLAWS,
    NUM_RACE_ABILITIES,
    INIT_SKILLS_VALUE,
    MAX_SKILLS_VALUE,
    MIN_SKILL_VALUE,
    MIN_SPARK_VALUE
} from "$config/character";
import {
    calculateAbilityCost,
    calculateCommonAbilitiesCost,
    getCharacterIncludedAbilities,
    isAbilityOwned,
    abilityLevelToNumber,
    characterAbilitiesToArray
} from "$lib/utils/abilities";
import { removeHTML } from "$lib/utils/strings";

export interface PointsBreakdownData {
    available: number;
    spent: number;
    max: number;
}

export interface CreationPointsBreakdown {
    skills: PointsBreakdownData;
    race_abilities: PointsBreakdownData;
    common_abilities: PointsBreakdownData;
    flaws: PointsBreakdownData;
}

/**
 * Manages character creation business logic with reactive state
 */
export class CharacterCreationManager {
    logged_character = $state<PrivateCharacter>() as PrivateCharacter;
    character = $state<PrivateCharacter>() as PrivateCharacter;
    race_abilities = $state<Ability[]>([]);
    race_birth_abilities = $state<Ability[]>([]);
    common_abilities = $state<Ability[]>([]);
    flaws = $state<Ability[]>([]);

    /**
     * Flattened array of all character abilities (derived from character.abilities)
     */
    private abilities_array = $derived(characterAbilitiesToArray(this.character.abilities));

    constructor(logged_character: PrivateCharacter, character: PrivateCharacter) {
        this.logged_character = logged_character;
        this.character = character;
    }

    /**
     * Sets the available abilities lists and ensures race birth abilities are present
     */
    setAbilitiesLists = (
        race_abilities: Ability[],
        race_birth_abilities: Ability[],
        common_abilities: Ability[],
        flaws: Ability[]
    ) => {
        this.race_abilities = race_abilities;
        this.race_birth_abilities = race_birth_abilities;
        this.common_abilities = common_abilities;
        this.flaws = flaws;

        // Ensure character has race birth abilities if race is already set
        this.ensureRaceBirthAbilities();
    };

    /**
     * Calculates skills points spent
     */
    private skills_spent = $derived.by(() => {
        if (!this.character.race) return 0;

        const init_skills = INIT_SKILLS_VALUE[this.character.race];
        if (!init_skills) return 0;

        let spent = 0;
        const skills_keys = Object.keys(init_skills) as (keyof SkillsSet)[];

        skills_keys.forEach((key) => {
            const current = this.character.skills_set[key].value;
            const initial = init_skills[key];
            spent += Math.max(0, current - initial);
        });

        return spent;
    });

    /**
     * Calculates race abilities count
     */
    private race_abilities_count = $derived(
        getCharacterIncludedAbilities(this.race_abilities, this.abilities_array).length
    );

    /**
     * Calculates common abilities points spent
     */
    private common_abilities_spent = $derived(
        calculateCommonAbilitiesCost(this.common_abilities, this.abilities_array)
    );

    /**
     * Calculates flaws points spent
     */
    private flaws_spent = $derived.by(() => {
        let sum = 0;
        this.flaws.forEach((ability) => {
            if (isAbilityOwned(ability, this.abilities_array)) {
                sum += ability.cost;
            }
        });
        return sum;
    });

    /**
     * Reactive points breakdown
     */
    points_breakdown = $derived.by((): CreationPointsBreakdown => {
        const max_skill_points = this.character.race ? (POINTS_TO_SPEND_SKILLS[this.character.race] ?? 5) : 5;
        return {
            skills: {
                spent: this.skills_spent,
                max: max_skill_points,
                available: max_skill_points - this.skills_spent
            },
            race_abilities: {
                spent: this.race_abilities_count,
                max: NUM_RACE_ABILITIES,
                available: NUM_RACE_ABILITIES - this.race_abilities_count
            },
            common_abilities: {
                spent: this.common_abilities_spent,
                max: POINTS_TO_SPEND_ABILITIES,
                available: POINTS_TO_SPEND_ABILITIES - this.common_abilities_spent
            },
            flaws: {
                spent: this.flaws_spent,
                max: MIN_POINTS_TO_SPEND_FLAWS,
                // For flaws, available represents how much is needed to reach minimum
                // If already at or above minimum, show 0
                available: Math.max(0, MIN_POINTS_TO_SPEND_FLAWS - this.flaws_spent)
            }
        };
    });

    /**
     * Validates if an ability can be purchased
     */
    canPurchaseAbility = (
        ability: Ability,
        level?: AbilityLevel
    ): { can_purchase: boolean; reason?: string } => {
        const breakdown = this.points_breakdown;
        const cost = level ? calculateAbilityCost(level) : ability.cost;

        // Check if ability is already owned
        const already_owned = isAbilityOwned(ability, this.abilities_array);
        if (already_owned && !ability.is_upgradable) {
            return { can_purchase: false, reason: "Abilità già posseduta" };
        }

        // Check specific pools
        const is_race = this.race_abilities.some((a) => a.id === ability.id);
        const is_common = this.common_abilities.some((a) => a.id === ability.id);
        const is_flaw = this.flaws.some((a) => a.id === ability.id);

        if (is_race && breakdown.race_abilities.available < 1) {
            return { can_purchase: false, reason: "Limite abilità di razza raggiunto" };
        }

        if (is_common && breakdown.common_abilities.available < cost) {
            return {
                can_purchase: false,
                reason: `Punti abilità insufficienti (${breakdown.common_abilities.available}/${cost})`
            };
        }

        // Flaws have no upper limit, only a minimum requirement
        // So we don't check available points for flaws

        return { can_purchase: true };
    };

    /**
     * Validates if a skill can be increased
     */
    canIncreaseSkill = (skill_name: keyof SkillsSet): { can_increase: boolean; reason?: string } => {
        if (!this.character.race) {
            return { can_increase: false, reason: "Seleziona prima una razza" };
        }

        const breakdown = this.points_breakdown;
        const max_skills = MAX_SKILLS_VALUE[this.character.race];
        const current_value = this.character.skills_set[skill_name].value;

        if (current_value >= max_skills[skill_name]) {
            return { can_increase: false, reason: "Valore massimo raggiunto" };
        }

        if (breakdown.skills.available < 1) {
            return { can_increase: false, reason: "Punti caratteristica insufficienti" };
        }

        return { can_increase: true };
    };

    /**
     * Validates if a skill can be decreased
     */
    canDecreaseSkill = (skill_name: keyof SkillsSet): { can_decrease: boolean; reason?: string } => {
        if (!this.character.race) {
            return { can_decrease: false, reason: "Seleziona prima una razza" };
        }

        const init_skills = INIT_SKILLS_VALUE[this.character.race];
        const current_value = this.character.skills_set[skill_name].value;
        const min_value = skill_name === "spark" ? MIN_SPARK_VALUE : MIN_SKILL_VALUE;

        if (current_value <= init_skills[skill_name] || current_value <= min_value) {
            return { can_decrease: false, reason: "Valore minimo raggiunto" };
        }

        return { can_decrease: true };
    };

    /**
     * Ensures that the character has all required race_at_birth abilities
     * for their current race. Adds missing abilities without removing existing ones.
     */
    private ensureRaceBirthAbilities = (): void => {
        // Early return if no race or no birth abilities available
        if (!this.character.race || !this.race_birth_abilities.length) {
            return;
        }

        // Get expected birth abilities for this race
        const expected_birth_abilities = this.race_birth_abilities
            .filter((ability) => ability.races.includes(this.character.race!));

        // Find missing abilities (expected but not present)
        const current_birth_ability_ids = this.character.abilities.race_at_birth.map(a => a.id);
        const missing_abilities = expected_birth_abilities
            .filter((ability) => !current_birth_ability_ids.includes(ability.id));

        // Add missing abilities
        if (missing_abilities.length > 0) {
            this.character.abilities.race_at_birth = [
                ...this.character.abilities.race_at_birth,
                ...missing_abilities
            ];
        }
    };

    /**
     * Maps AbilityType to the corresponding key in AbilitiesByType
     */
    private getAbilitiesKey = (type: string): keyof typeof this.character.abilities => {
        return type === 'flaw' ? 'flaws' : type as keyof typeof this.character.abilities;
    };

    /**
     * Handles ability purchase changes and updates character abilities
     */
    handleAbilityChange = (event: AbilityPurchaseEvent): void => {
        const { ability, action, level } = event;
        const abilities_key = this.getAbilitiesKey(ability.type);

        switch (action) {
            case "add":
                // Add new ability to the appropriate type array
                const ability_to_add: Ability = {
                    ...ability,
                    level: abilityLevelToNumber(level)
                };
                this.character.abilities[abilities_key] = [
                    ...this.character.abilities[abilities_key],
                    ability_to_add
                ];
                break;

            case "remove":
                // Remove ability from the appropriate type array
                this.character.abilities[abilities_key] = this.character.abilities[abilities_key].filter(
                    (a: Ability) => a.id !== ability.id
                );
                break;

            case "upgrade":
            case "downgrade":
                // Update ability level in the appropriate type array
                this.character.abilities[abilities_key] = this.character.abilities[abilities_key].map((a: Ability) =>
                    a.id === ability.id ? { ...a, level: abilityLevelToNumber(level) } : a
                );
                break;
        }
    };


    /**
     * Handles race change: resets sub_race, removes old race abilities, adds new race birth abilities,
     * and adjusts skills to respect new race limits
     */
    onRaceChange = (new_race: string | null): void => {
        this.character.sub_race = null;

        if (!new_race || !this.race_birth_abilities) return;

        // Clear race-specific abilities
        this.character.abilities.race = [];
        this.character.abilities.race_at_birth = [];

        // Add new race birth abilities for the selected race
        this.character.abilities.race_at_birth = this.race_birth_abilities
            .filter((ability) => ability.races.includes(new_race));

        // Adjust skills to respect new race limits
        const new_init_skills = INIT_SKILLS_VALUE[new_race];
        const new_max_skills = MAX_SKILLS_VALUE[new_race];

        if (!new_init_skills || !new_max_skills) return;

        // Iterate through all skills and adjust them
        const skills_keys = Object.keys(new_init_skills) as (keyof SkillsSet)[];
        skills_keys.forEach((skill_name) => {
            const current_value = this.character.skills_set[skill_name].value;
            const new_init = new_init_skills[skill_name];
            const new_max = new_max_skills[skill_name];

            // If current value is below new init, set to new init (consumes points)
            if (current_value < new_init) {
                this.character.skills_set[skill_name] = { value: new_init, bonus: 0, total: new_init };
            }
            // If current value is above new max, set to new max (returns points)
            else if (current_value > new_max) {
                this.character.skills_set[skill_name] = { value: new_max, bonus: 0, total: new_max };
            }
        });
    };

    /**
     * Prepares character data for saving
     */
    prepareDataForSave = (type: "draft" | "pending_approval") => {
        // Prepare abilities data with ability_id and level
        const abilities_to_send = this.abilities_array.map((ability) => ({
            ability_id: ability.id,
            level: ability.level
        }));

        const real_sub_race = this.character.sub_race && this.character.sub_race.trim() !== "" ? this.character.sub_race : null;

        // Extract skill base values (only value, not bonus or total)
        const skills_values: Record<string, number> = {};
        for (const skill_key in this.character.skills_set) {
            const typed_key = skill_key as keyof SkillsSet;
            skills_values[skill_key] = this.character.skills_set[typed_key].value;
        }

        let data: Record<string, unknown> = {
            race: this.character.race,
            sub_race: real_sub_race,
            profile_image: this.character.profile_image,
            profile_thumbnail: this.character.profile_thumbnail,
            hair_color: this.character.hair_color,
            eyes_color: this.character.eyes_color,
            height: this.character.height,
            real_age: this.character.real_age,
            apparent_age: this.character.apparent_age,
            status: type,
            abilities: abilities_to_send,
            skills_set: skills_values
        };

        if (this.character.private_background && this.character.private_background.trim() !== "")
            data.private_background = removeHTML(this.character.private_background.trim());

        return data;
    };
}
