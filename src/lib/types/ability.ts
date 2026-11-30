// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-03-05
//

export type AbilityType = "race_at_birth" | "race" | "common" | "flaw";
export type AbilityUseType = "active" | "passive";
export type AbilityDurationType = "combat" | "real_time";

/** Represents the requirement of a skill for an ability */
export type AbilitySkillRequirement = {
    skill: string;
    min_value: number;
}

/** Represents the requirements for an ability */
export type AbilityRequirements = {
    skills?: AbilitySkillRequirement[];
    abilities?: string[];
}

/** Represents the duration of an ability */
export type AbilityDuration = {
    turns: number;
    type: AbilityDurationType;
    hours?: number;
}

/** Represents a character's ability */
export type Ability = {
    id: number;
    name: string;
    type: AbilityType;
    use_type: AbilityUseType;
    races: string[];
    sub_races: string[];
    description: string;
    cost: number;
    is_upgradable: boolean;
    is_active: boolean;
    level?: number;
    skills_modified?: string[];
    duration?: AbilityDuration;
    requirements?: AbilityRequirements;
}

/*
 * AbilitiesByType - grouping of the abilities by type
 */
export interface AbilitiesByType {
    race_at_birth: Ability[];
    race: Ability[];
    common: Ability[];
    flaws: Ability[];
}

/** Represents the level of an ability (for tiered abilities) */
export type AbilityLevel = 'base' | 'medium' | 'expert' | 1 | 2 | 3;

/** Mapping from AbilityLevel to Italian labels */
export const ABILITY_LEVEL_LABELS: Record<AbilityLevel, string> = {
    base: 'base',
    medium: 'medio',
    expert: 'esperto',
    1: 'base',
    2: 'medio',
    3: 'esperto'
};

/** Mapping from AbilityLevel to color for ui */
export const ABILITY_LEVEL_COLORS: Record<AbilityLevel, string> = {
    base: 'success',
    medium: 'warning',
    expert: 'danger',
    1: 'success',
    2: 'warning',
    3: 'danger'
};

/** Filter options for abilities queries */
export type AbilitiesFilter = {
    limit?: number;
    offset?: number;
    type?: AbilityType;
    use_type?: AbilityUseType;
    race?: string;
    sub_race?: string;
    cost_min?: number;
    cost_max?: number;
    search?: string;
    order_by?: 'name' | 'type' | 'cost' | 'id';
    order_direction?: 'asc' | 'desc';
    include_inactive?: boolean;
}

/** Abilty sent as an input in a PUT request */
export interface InputAbility {
    ability_id: number;
    level: number;
}

/** Payload for creating a new ability */
export interface CreateAbilityPayload {
    name: string;
    type: AbilityType;
    use_type: AbilityUseType;
    description: string;
    cost: number;
    is_upgradable: boolean;
    duration_turns?: number;
    duration_hours?: number;
    duration_type?: AbilityDurationType;
    races: string[];
    sub_races: string[];
    skills_modified: string[];
    requirements?: AbilityRequirements;
}

/** Payload for updating an existing ability */
export interface UpdateAbilityPayload extends Partial<CreateAbilityPayload> {
    is_active?: boolean;
}

/** Info about characters using a specific ability */
export interface AbilityUsageInfo {
    character_count: number;
    character_names: string[];
}