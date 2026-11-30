import type { Ability, AbilityLevel } from "$lib/types/ability";
import { ROLE_ADMIN, ROLE_MASTER, type CooldownInfo, type PrivateCharacter, type SkillsSet } from "$lib/types/character";
import type { AbilityPurchaseEvent, PurchaseDetails } from "$lib/types/form";
import {
    MAX_SKILLS_VALUE,
    MIN_SKILL_VALUE,
    MIN_SPARK_VALUE,
    RACE_ABILITIES_COST,
    SKILL_EDIT_COST
} from "$config/character";
import {
    calculateAbilityCost,
    isAbilityOwned,
    abilityLevelToNumber,
    characterAbilitiesToArray
} from "$lib/utils/abilities";
import { getCooldownInfo } from "$lib/utils/character";

export interface ExperienceBreakdownData {
    available: number;
    spent: number;
    total: number;
}

export interface EditPointsBreakdown {
    experience: ExperienceBreakdownData;
}

interface PendingAbilityChange {
    action: 'add' | 'upgrade';
    from_level?: number;
    to_level: number;
    ability: Ability;
}

/**
 * Manages character editing with experience and cooldown logic
 */
export class CharacterEditManager {
    logged_character = $state<PrivateCharacter>() as PrivateCharacter;
    character = $state<PrivateCharacter>() as PrivateCharacter;
    common_abilities = $state<Ability[]>([]);
    race_abilities = $state<Ability[]>([]);
    flaws = $state<Ability[]>([]);

    logged_character_is_master = $derived(this.logged_character.role === ROLE_MASTER || this.logged_character.role === ROLE_ADMIN);

    /**
     * Initial snapshot of character abilities when manager was created
     */
    private initial_abilities: Ability[];

    /**
     * Initial snapshot of character skills when manager was created
     */
    private initial_skills: SkillsSet;

    /**
     * Pending ability changes in this session (ability_id -> change details)
     */
    private pending_ability_changes = $state<Record<number, PendingAbilityChange>>({});

    /**
     * Pending ability removals in this session (array of ability_id to remove)
     */
    private pending_ability_removals = $state<number[]>([]);

    /**
     * Pending skills changes in this session (skill_name -> new value)
     */
    private pending_skills_changes = $state<Partial<SkillsSet>>({});

    /**
     * Current purchase details (only 1 purchase allowed per cooldown period)
     */
    current_purchase = $state<PurchaseDetails | null>(null);

    /**
     * Reset counter - increments every time resetPurchase is called
     * Used as key for child components to force remount
     */
    reset_counter = $state(0);

    /**
     * Current skills set with pending changes applied
     */
    current_skills_set = $derived.by((): SkillsSet => {
        return {
            ...this.initial_skills,
            ...this.pending_skills_changes
        };
    });

    /**
     * Current abilities with pending changes applied
     */
    private abilities_array = $derived.by(() => {
        // Start with initial abilities
        const result: Ability[] = [...this.initial_abilities];

        // Apply pending changes
        Object.values(this.pending_ability_changes).forEach((change) => {
            const existing_index = result.findIndex((a) => a.id === change.ability.id);

            if (change.action === 'add') {
                if (existing_index === -1) {
                    result.push({
                        ...change.ability,
                        level: change.to_level
                    });
                }
            } else if (change.action === 'upgrade') {
                if (existing_index !== -1) {
                    result[existing_index] = {
                        ...result[existing_index],
                        level: change.to_level
                    };
                }
            }
        });

        // Filter out removed abilities
        return result.filter((ability) => !this.pending_ability_removals.includes(ability.id));
    });

    /**
     * Current character with pending ability and skills changes applied
     */
    current_character = $derived.by((): PrivateCharacter => {
        // Group abilities by type
        const abilities_by_type: typeof this.character.abilities = {
            common: [],
            race: [],
            race_at_birth: [],
            flaws: []
        };

        this.abilities_array.forEach((ability) => {
            if (ability.type === 'flaw') {
                abilities_by_type.flaws.push(ability);
            } else if (ability.type === 'race') {
                abilities_by_type.race.push(ability);
            } else if (ability.type === 'race_at_birth') {
                abilities_by_type.race_at_birth.push(ability);
            } else if (ability.type === 'common') {
                abilities_by_type.common.push(ability);
            }
        });

        return {
            ...this.character,
            abilities: abilities_by_type,
            skills_set: this.current_skills_set
        };
    });

    constructor(logged_character: PrivateCharacter, character: PrivateCharacter) {
        this.logged_character = logged_character;
        this.character = character;

        // Save initial state snapshots
        this.initial_abilities = characterAbilitiesToArray(character.abilities);
        this.initial_skills = { ...character.skills_set };
    }

    /**
     * Sets the available common abilities list
     */
    setCommonAbilitiesList = (common_abilities: Ability[]) => {
        this.common_abilities = common_abilities;
    };

    /**
     * Sets the available race abilities list
     */
    setRaceAbilitiesList = (race_abilities: Ability[]) => {
        this.race_abilities = race_abilities;
    };

    /**
     * Sets the available flaws list
     */
    setFlawsList = (flaws: Ability[]) => {
        this.flaws = flaws;
    };

    /**
     * Calculates skills points spent based on increases from initial state
     */
    private skills_spent = $derived.by(() => {
        if (!this.character.race) return 0;

        let spent = 0;
        const skills = this.current_skills_set;
        const initial = this.initial_skills;

        // Calculate cost for each skill increase
        for (const skill_key in skills) {
            const key = skill_key as keyof SkillsSet;
            const current_value = skills[key].value;
            const initial_value = initial[key].value;
            const increase = current_value - initial_value;

            // Each point increase costs SKILL_EDIT_COST XP (100 in edit mode)
            spent += increase * SKILL_EDIT_COST;
        }

        return spent;
    });

    /**
     * Calculates common abilities points spent based on new abilities or upgrades from initial state
     */
    private common_abilities_spent = $derived.by(() => {
        let spent = 0;

        // Check each current ability
        for (const current_ability of this.abilities_array) {
            // Only consider common abilities
            const is_common = this.common_abilities.some((a) => a.id === current_ability.id);
            if (!is_common) continue;

            // Find if this ability existed in initial state
            const initial_ability = this.initial_abilities.find(
                (a) => a.id === current_ability.id
            );

            if (!initial_ability) {
                // New ability - calculate full cost
                const level = current_ability.level ?? 1;
                spent += calculateAbilityCost(level as AbilityLevel);
            } else if (
                current_ability.level !== undefined &&
                initial_ability.level !== undefined &&
                current_ability.level > initial_ability.level
            ) {
                // Upgraded ability - calculate cost difference
                const current_cost = calculateAbilityCost(current_ability.level as AbilityLevel);
                const initial_cost = calculateAbilityCost(initial_ability.level as AbilityLevel);
                spent += current_cost - initial_cost;
            }
        }

        return spent;
    });

    /**
     * Calculates race abilities points spent based on new abilities from initial state
     */
    private race_abilities_spent = $derived.by(() => {
        let spent = 0;

        // Check each current ability
        for (const current_ability of this.abilities_array) {
            // Only consider race abilities
            const is_race = this.race_abilities.some((a) => a.id === current_ability.id);
            if (!is_race) continue;

            // Find if this ability existed in initial state
            const initial_ability = this.initial_abilities.find(
                (a) => a.id === current_ability.id
            );

            if (!initial_ability) {
                // New race ability - costs RACE_ABILITIES_COST XP
                spent += RACE_ABILITIES_COST;
            }
            // Note: Race abilities cannot be upgraded, so no need to check for level changes
        }

        return spent;
    });

    /**
     * Calculates total experience spent (only for players, masters have unlimited)
     */
    private experience_spent = $derived(
        this.logged_character_is_master
            ? 0
            : this.skills_spent + this.common_abilities_spent + this.race_abilities_spent
    );

    /**
     * Reactive points breakdown
     */
    points_breakdown = $derived.by((): EditPointsBreakdown => {
        const total_xp = this.character.experience || 0;
        const spent_xp = this.experience_spent;

        return {
            experience: {
                total: total_xp,
                spent: spent_xp,
                // Masters see current XP, players see remaining after spending
                available: this.logged_character_is_master ? total_xp : total_xp - spent_xp
            }
        };
    });

    /**
     * Calculates cooldown information based on last_xp_spent_at
     */
    cooldown_info = $derived.by((): CooldownInfo => getCooldownInfo(this.character));

    /**
     * Validates if an ability can be purchased with experience
     */
    canPurchaseAbility = (
        ability: Ability,
        level?: AbilityLevel
    ): { can_purchase: boolean; reason?: string } => {
        // Check if it's a common or race ability (only these can be purchased in post-approval)
        const is_common = this.common_abilities.some((a) => a.id === ability.id);
        const is_race = this.race_abilities.some((a) => a.id === ability.id);

        if (!is_common && !is_race) {
            return { can_purchase: false, reason: "Solo abilità comuni o di razza modificabili" };
        }

        const breakdown = this.points_breakdown;

        // Calculate cost based on ability type
        let cost: number;
        if (is_race) {
            cost = RACE_ABILITIES_COST;
        } else if (level) {
            cost = calculateAbilityCost(level);
        } else {
            cost = ability.cost;
        }

        // Check if ability is already owned
        const already_owned = isAbilityOwned(ability, this.abilities_array);
        if (already_owned && !ability.is_upgradable) {
            return { can_purchase: false, reason: "Abilità già posseduta" };
        }

        if (breakdown.experience.available < cost) {
            return {
                can_purchase: false,
                reason: `Esperienza insufficiente (${breakdown.experience.available}/${cost})`
            };
        }

        return { can_purchase: true };
    };

    /**
     * Validates if a skill can be increased
     */
    canIncreaseSkill = (skill_name: keyof SkillsSet): { can_increase: boolean; reason?: string } => {
        if (!this.character.race) {
            return { can_increase: false, reason: "Errore: razza non definita" };
        }

        const breakdown = this.points_breakdown;
        const max_skills = MAX_SKILLS_VALUE[this.character.race];
        const current_value = this.character.skills_set[skill_name].value;

        if (current_value >= max_skills[skill_name]) {
            return { can_increase: false, reason: "Valore massimo raggiunto" };
        }

        if (breakdown.experience.available < 1) {
            return { can_increase: false, reason: "Esperienza insufficiente" };
        }

        return { can_increase: true };
    };

    /**
     * Validates if a skill can be decreased
     */
    canDecreaseSkill = (skill_name: keyof SkillsSet): { can_decrease: boolean; reason?: string } => {
        // Only masters can decrease skills in post-approval mode
        if (!this.logged_character_is_master) {
            return { can_decrease: false, reason: "Non puoi diminuire le caratteristiche dopo l'approvazione" };
        }

        if (!this.character.race) {
            return { can_decrease: false, reason: "Errore: razza non definita" };
        }

        // Check minimum value
        const current_value = this.current_skills_set[skill_name].value;
        const min_value = skill_name === 'spark' ? MIN_SPARK_VALUE : MIN_SKILL_VALUE;

        if (current_value <= min_value) {
            return { can_decrease: false, reason: "Valore minimo raggiunto" };
        }

        return { can_decrease: true };
    };

    /**
     * Checks if an ability was added or upgraded in this session
     */
    private isAbilityPendingChange = (ability_id: number): boolean => {
        return ability_id in this.pending_ability_changes;
    };

    /**
     * Checks if a player can remove/downgrade an ability
     */
    canPlayerModifyAbility = (ability_id: number): boolean => {
        // Master can always modify
        if (this.logged_character_is_master) return true;

        // Players can only remove/downgrade abilities they added/upgraded in this session
        return this.isAbilityPendingChange(ability_id);
    };

    /**
     * Checks if a player can remove an ability (only if added ex-novo in this session)
     */
    canPlayerRemoveAbility = (ability_id: number): boolean => {
        // Master can always remove
        if (this.logged_character_is_master) return true;

        // Player can remove only if:
        // 1. The ability is in pending_ability_changes
        // 2. The ability was added ex-novo (action === 'add')
        const pending = this.pending_ability_changes[ability_id];
        return pending?.action === 'add';
    };

    /**
     * Checks if a player can downgrade an ability (only if modified in this session)
     */
    canPlayerDowngradeAbility = (ability_id: number): boolean => {
        // Master can always downgrade
        if (this.logged_character_is_master) return true;

        // Player can downgrade if the ability has any pending changes
        return ability_id in this.pending_ability_changes;
    };

    /**
     * Handles skill value changes
     */
    handleSkillChange = (skill_name: keyof SkillsSet, new_value: number): void => {
        const old_value = this.initial_skills[skill_name].value;
        const difference = new_value - old_value;

        // If no change, clear the skill from pending changes
        if (difference === 0) {
            delete this.pending_skills_changes[skill_name];

            // If this was the current purchase, clear it
            if (this.current_purchase?.type === 'stat_increase' &&
                this.current_purchase.skill_name === skill_name) {
                this.current_purchase = null;
            }
            return;
        }

        // Check if a purchase is already pending (only for players)
        if (!this.logged_character_is_master &&
            this.current_purchase &&
            !(this.current_purchase.type === 'stat_increase' &&
              this.current_purchase.skill_name === skill_name)) {
            // Cannot make another purchase
            return;
        }

        // Update pending skills changes
        this.pending_skills_changes[skill_name] = { value: new_value, bonus: 0, total: new_value };

        // Track as current purchase
        this.current_purchase = {
            type: 'stat_increase',
            skill_name,
            cost: difference * SKILL_EDIT_COST
        };
    };

    /**
     * Handles ability purchase changes
     */
    handleAbilityChange = (event: AbilityPurchaseEvent): void => {
        const { ability, action, level } = event;
        const level_number = abilityLevelToNumber(level);

        // Level is required for add/upgrade/downgrade actions
        if (level_number === undefined && action !== 'remove') {
            console.warn(`Level is required for action ${action}`);
            return;
        }

        // Determine if this is a race or common ability
        const is_race = this.race_abilities.some((a) => a.id === ability.id);
        const is_common = this.common_abilities.some((a) => a.id === ability.id);

        switch (action) {
            case "add":
                // Check if this is the first purchase or if we're already purchasing this ability (only for players)
                if (!this.logged_character_is_master && this.current_purchase) {
                    const same_ability = this.current_purchase.ability_id === ability.id;
                    if (!same_ability) {
                        // Cannot make another purchase
                        return;
                    }
                }

                // Determine purchase type and cost
                let purchase_type: 'race_ability' | 'common_ability_new';
                let cost: number;
                if (is_race) {
                    purchase_type = 'race_ability';
                    cost = RACE_ABILITIES_COST;
                } else {
                    purchase_type = 'common_ability_new';
                    cost = calculateAbilityCost(level_number! as AbilityLevel);
                }

                // Add as pending change
                this.pending_ability_changes[ability.id] = {
                    action: 'add',
                    to_level: level_number!,
                    ability
                };

                // Track as current purchase
                this.current_purchase = {
                    type: purchase_type,
                    ability_id: ability.id,
                    ability_name: ability.name,
                    cost
                };
                break;

            case "upgrade":
                // Check if this is the first purchase or if we're already upgrading this ability (only for players)
                if (!this.logged_character_is_master && this.current_purchase) {
                    const same_ability = this.current_purchase.ability_id === ability.id;
                    if (!same_ability) {
                        // Cannot make another purchase
                        return;
                    }
                }

                // Find initial level
                const initial_ability = this.initial_abilities.find((a) => a.id === ability.id);
                const initial_level = initial_ability?.level || 1;

                // Calculate cost for upgrade
                const old_cost = calculateAbilityCost(initial_level as AbilityLevel);
                const new_cost = calculateAbilityCost(level_number! as AbilityLevel);
                const upgrade_cost = new_cost - old_cost;

                // Check if this ability already has a pending change
                const existing_pending = this.pending_ability_changes[ability.id];

                if (existing_pending) {
                    // Update the pending change
                    existing_pending.to_level = level_number!;
                } else {
                    this.pending_ability_changes[ability.id] = {
                        action: 'upgrade',
                        from_level: initial_level,
                        to_level: level_number!,
                        ability
                    };
                }

                // Track as current purchase
                this.current_purchase = {
                    type: 'common_ability_upgrade',
                    ability_id: ability.id,
                    ability_name: ability.name,
                    cost: upgrade_cost
                };
                break;

            case "remove":
                // Check if player can remove (must be pending or be master)
                if (!this.canPlayerModifyAbility(ability.id)) {
                    console.warn('Player cannot remove ability not added in this session');
                    break;
                }

                // If it's a pending change, just remove it
                if (this.pending_ability_changes[ability.id]) {
                    delete this.pending_ability_changes[ability.id];

                    // Clear current purchase if this was it
                    if (this.current_purchase?.ability_id === ability.id) {
                        this.current_purchase = null;
                    }
                } else if (this.logged_character_is_master) {
                    // Master can remove non-pending abilities
                    // Add to removals array (check for duplicates)
                    if (!this.pending_ability_removals.includes(ability.id)) {
                        this.pending_ability_removals.push(ability.id);
                    }
                }
                break;

            case "downgrade":
                // Check if player can downgrade (must be pending or be master)
                if (!this.canPlayerModifyAbility(ability.id)) {
                    console.warn('Player cannot downgrade ability not upgraded in this session');
                    break;
                }

                const pending = this.pending_ability_changes[ability.id];
                const initial_ability_for_downgrade = this.initial_abilities.find((a) => a.id === ability.id);

                if (pending) {
                    // If downgrading to initial level, remove the pending change
                    if (initial_ability_for_downgrade && level_number === initial_ability_for_downgrade.level) {
                        delete this.pending_ability_changes[ability.id];

                        // Clear current purchase
                        if (this.current_purchase?.ability_id === ability.id) {
                            this.current_purchase = null;
                        }
                    } else {
                        // Update pending change with new level and recalculate cost
                        pending.to_level = level_number!;

                        const initial_level_for_cost = initial_ability_for_downgrade?.level || 1;
                        const old_cost_downgrade = calculateAbilityCost(initial_level_for_cost as AbilityLevel);
                        const new_cost_downgrade = calculateAbilityCost(level_number! as AbilityLevel);
                        const upgrade_cost_downgrade = new_cost_downgrade - old_cost_downgrade;

                        // Update current purchase cost
                        if (this.current_purchase?.ability_id === ability.id) {
                            this.current_purchase.cost = upgrade_cost_downgrade;
                        }
                    }
                } else if (this.logged_character_is_master) {
                    // Master can downgrade non-pending abilities
                    this.pending_ability_changes[ability.id] = {
                        action: 'upgrade',
                        from_level: initial_ability_for_downgrade?.level,
                        to_level: level_number!,
                        ability
                    };
                }
                break;
        }
    };

    /**
     * Resets the current purchase and all pending changes
     */
    resetPurchase = (): void => {
        this.current_purchase = null;
        this.pending_skills_changes = {};
        this.pending_ability_changes = {};
        this.pending_ability_removals = [];
        this.reset_counter++;
    };

    /**
     * Prepares character data for saving
     */
    prepareDataForSave = () => {
        // Prepare abilities data with ability_id and level
        const abilities_to_send = this.abilities_array.map((ability) => ({
            ability_id: ability.id,
            level: ability.level
        }));

        // Extract skill base values (only value, not bonus or total)
        const skills_values: Record<string, number> = {};
        for (const skill_key in this.current_skills_set) {
            const typed_key = skill_key as keyof SkillsSet;
            skills_values[skill_key] = this.current_skills_set[typed_key].value;
        }

        // Extract skill bonuses
        const skill_bonuses: Record<string, number> = {};
        for (const skill_key in this.current_skills_set) {
            const typed_key = skill_key as keyof SkillsSet;
            skill_bonuses[skill_key] = this.current_skills_set[typed_key].bonus;
        }

        const real_sub_race = this.character.sub_race && this.character.sub_race.trim() !== "" ? this.character.sub_race : null;

        let data: Record<string, unknown> = {
            profile_image: this.character.profile_image,
            profile_thumbnail: this.character.profile_thumbnail,
            hair_color: this.character.hair_color,
            eyes_color: this.character.eyes_color,
            height: this.character.height,
            real_age: this.character.real_age,
            apparent_age: this.character.apparent_age,
            public_background: this.character.public_background,
            abilities: abilities_to_send,
            skills_set: skills_values,
            skill_bonuses
        };

        if (this.logged_character_is_master) {
            data = {
                ...this.character,
                sub_race: real_sub_race,
                abilities: abilities_to_send,
                skills_set: skills_values,
                skill_bonuses
            };
            delete data.last_xp_spent_at;
            delete data.created_at;
            delete data.updated_at;
        }

        return data;
    };
}
