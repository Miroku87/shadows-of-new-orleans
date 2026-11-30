import { type Ability, type AbilitiesByType, type AbilityLevel, ABILITY_LEVEL_LABELS } from "$lib/types/ability";
import type { AbilityValidationState } from "$lib/types/form";
import type { PrivateCharacter } from "$lib/types/character";
import {
    COMMON_ABILITY_COST_BASE,
    COMMON_ABILITY_COST_MEDIUM,
    COMMON_ABILITY_COST_EXPERT
} from "$config/character";

/**
 * Converts AbilitiesByType to a flat array of Ability
 */
export const characterAbilitiesToArray = (abilities: AbilitiesByType): Ability[] => {
    return Object.values(abilities).flat();
};

/**
 * Maps AbilityLevel to number for Ability.level
 */
export const abilityLevelToNumber = (level?: AbilityLevel): number | undefined => {
    if (!level) return undefined;
    switch (level) {
        case "base":
            return 1;
        case "medium":
            return 2;
        case "expert":
            return 3;
    }
};

/**
 * Maps number to AbilityLevel
 */
export const abilityNumberToLevel = (num?: number): AbilityLevel | undefined => {
    if (!num) return undefined;
    switch (num) {
        case 1:
            return "base";
        case 2:
            return "medium";
        case 3:
            return "expert";
        default:
            return undefined;
    }
};

/**
 * Calculates the total cumulative cost for an ability at a given level
 * Base: 50, Medium: 120 (50+70), Expert: 220 (50+70+100)
 */
export const calculateAbilityCost = (level: AbilityLevel | number): number => {
    switch (level) {
        case 'base':
        case 1:
            return COMMON_ABILITY_COST_BASE;
        case 'medium':
        case 2:
            return COMMON_ABILITY_COST_BASE + COMMON_ABILITY_COST_MEDIUM;
        case 'expert':
        case 3:
            return COMMON_ABILITY_COST_BASE + COMMON_ABILITY_COST_MEDIUM + COMMON_ABILITY_COST_EXPERT;
    }

    return 0;
};

/**
 * Calculates the total cumulative cost for a list of common abilities
 */
export const calculateCommonAbilitiesCost = (common_abilities: Ability[], character_abilities: Ability[] | AbilitiesByType): number => {
    const abilities_array = Array.isArray(character_abilities) ? character_abilities : characterAbilitiesToArray(character_abilities);

    const total = common_abilities.reduce((sum: number, ability: Ability) => {
        const ability_data = abilities_array.find((a) => a.id === ability.id);
        if (!ability_data) return sum;

        const level = ability_data?.level || 1;
        const cost = calculateAbilityCost(level);

        return sum + cost;
    }, 0);

    return total;
};

/**
 * Calculates the incremental cost for upgrading to a specific level
 * Base: 50, Medium: 70, Expert: 100
 */
export const calculateAbilityCostIncremental = (level: AbilityLevel): number => {
    switch (level) {
        case 'base':
            return COMMON_ABILITY_COST_BASE;
        case 'medium':
            return COMMON_ABILITY_COST_MEDIUM;
        case 'expert':
            return COMMON_ABILITY_COST_EXPERT;
    }

    return 1;
};

/**
 * Returns true if an ability is considered as "common"
 * @param abilities 
 * @returns 
 */
export const isAbilityCommon = (ability: Ability) => {
    if (ability.type === 'race_at_birth' || ability.type === 'flaw') return false;

    return ability.is_upgradable;
}

/**
 * Returns true if an ability is part of the given array of abilities
 * @param abilities_list
 * @param ability_id
 * @returns 
 */
export const isAbilityIncluded = (abilities: Ability[], ability_id: number) => {
    return abilities.some((ability) => ability.id === ability_id);
};

/**
 * Returns true if an ability is owned by the character
 * @param abilities_list
 * @param ability_id
 * @returns
 */
export const isAbilityOwned = (ability: Ability, character_abilities: Ability[] | AbilitiesByType) => {
    const abilities_array = Array.isArray(character_abilities) ? character_abilities : characterAbilitiesToArray(character_abilities);
    return abilities_array.some((owned_ability) => owned_ability.id === ability.id);
};

/**
 * Returns the list of common abilities from a list
 * @param common_abilities
 * @param character_abilities
 * @returns
 */
export const getCharacterIncludedAbilities = (abilities: Ability[], character_abilities: Ability[] | AbilitiesByType): Ability[] => {
    const abilities_array = Array.isArray(character_abilities) ? character_abilities : characterAbilitiesToArray(character_abilities);
    return abilities_array.filter(ability => isAbilityIncluded(abilities, ability.id));
};

/**
 * Counts abilities matching a pattern (e.g., "4 vampire abilities")
 */
export const countAbilitiesByPattern = (
    character: PrivateCharacter,
    pattern: string
): number => {
    // Parse pattern like "4 vampire abilities" or "3 vampire abilities"
    const pattern_lower = pattern.toLowerCase();

    // Extract the race/type from pattern
    if (
        (pattern_lower.includes('vampire') && character.race === "vampire")
        || (pattern_lower.includes('shifter') && character.race === "shifter")
        || (pattern_lower.includes('gifted') && character.race === "gifted")
    ) {
        return character.abilities.race.length;
    }

    return 0;
};

/**
 * Validates if an ability can be acquired based on character stats and owned abilities
 */
export const validateAbilityRequirements = (
    ability: Ability,
    character: PrivateCharacter,
    owned_and_selected: Ability[]
): AbilityValidationState => {
    if (!ability.requirements) {
        return { is_valid: true };
    }

    // Check skill requirements
    if (ability.requirements.skills) {
        for (const skill_req of ability.requirements.skills) {
            const skill_value = character.skills_set[skill_req.skill as keyof typeof character.skills_set];
            if (skill_value.total < skill_req.min_value) {
                return {
                    is_valid: false,
                    reason: `Richiede ${skill_req.skill} >= ${skill_req.min_value}`
                };
            }
        }
    }

    // Check ability requirements
    if (ability.requirements.abilities) {
        for (const ability_req of ability.requirements.abilities) {
            // Parse requirements like "4 vampire abilities"
            const match = ability_req.match(/^(\d+)\s+(.+)\s+abilities?$/i);
            if (!match) continue;

            const required_count = parseInt(match[1]);
            const ability_type = match[2];

            const current_count = countAbilitiesByPattern(
                character,
                ability_req
            );

            if (current_count < required_count) {
                return {
                    is_valid: false,
                    reason: `Richiede ${required_count} abilità ${ability_type} (${current_count}/${required_count})`
                };
            }
        }
    }

    return { is_valid: true };
};