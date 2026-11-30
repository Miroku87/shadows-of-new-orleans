import type { AbilitiesByType, Ability, InputAbility } from "$lib/types/ability";
import { NetworthDisadvantaged, NetworthMagnate, NetworthMediumClass, NetworthRich, NetworthWealthy, STATUS_DRAFT, STATUS_APPROVED, type CooldownInfo, type Networth, type PrivateCharacter, type SkillsSet } from "$lib/types/character";
import {
    INIT_SKILLS_VALUE,
    MAX_SKILLS_VALUE,
    POINTS_TO_SPEND_SKILLS,
    POINTS_TO_SPEND_ABILITIES,
    MIN_POINTS_TO_SPEND_FLAWS,
    NUM_RACE_ABILITIES,
    MIN_SPARK_VALUE,
    MIN_SKILL_VALUE,
    COOLDOWN_DAYS,
    SKILL_EDIT_COST,
    RACE_ABILITIES_COST
} from "$lib/config/character";
import { calculateAbilityCost, calculateCommonAbilitiesCost, isAbilityCommon } from "./abilities";
import { ABILITY_ID_NULLATENENTE, ABILITY_ID_PATRIMONIO } from "$config/abilities";

/**
 * Translations for character roles (English to Italian, for display)
 */
export const ROLE_TRANSLATIONS: Record<string, string> = {
    "player": "giocatore",
    "master": "master",
    "admin": "amministratore",
};

/**
 * Translations for character roles (English to Italian lowercase, for search)
 */
export const ROLE_ENGLISH_TO_ITALIAN_SEARCH: Record<string, string> = {
    "player": "giocatore",
    "master": "master",
    "admin": "amministratore",
};

/**
 * Result type for validation functions
 */
export type ValidationResult = {
    is_valid: boolean;
    points_spent?: number;
    count?: number;
    error?: string;
};

/**
 * Validates that the SkillSet doesn't exceed the maximum points allowed
 */
export const validateSkillsSetPoints = (skills_set: SkillsSet, race: string): ValidationResult => {
    const init_values = INIT_SKILLS_VALUE[race];
    const max_values = MAX_SKILLS_VALUE[race];
    const min_values: Record<string, number> = {};

    Object.keys(skills_set).forEach(skill => min_values[skill] = skill === "spark" ? MIN_SPARK_VALUE : MIN_SKILL_VALUE);

    if (!init_values || !max_values) {
        return {
            is_valid: false,
            error: `Razza non valida: ${race}`
        };
    }

    // Calculate points spent
    let points_spent = 0;
    const skill_names: (keyof SkillsSet)[] = Object.keys(skills_set).map(skill => (skill as keyof SkillsSet));

    for (const skill_name of skill_names) {
        const current_value = skills_set[skill_name].value;
        const init_value = init_values[skill_name];
        const max_value = max_values[skill_name];
        const min_value = min_values[skill_name];

        // Check if value exceeds maximum
        if (current_value > max_value) {
            return {
                is_valid: false,
                points_spent,
                error: `Il valore di ${skill_name} (${current_value}) supera il massimo consentito (${max_value})`
            };
        }

        // Check if value is below initial
        if (current_value < min_value) {
            return {
                is_valid: false,
                points_spent,
                error: `Il valore di ${skill_name} (${current_value}) è inferiore al valore minimo (${min_value})`
            };
        }

        points_spent += current_value - init_value;
    }

    const max_points = POINTS_TO_SPEND_SKILLS[race] ?? 5;
    if (points_spent > max_points) {
        return {
            is_valid: false,
            points_spent,
            error: `Non puoi spendere più di ${max_points} punti per le caratteristiche (spesi: ${points_spent})`
        };
    }

    return {
        is_valid: true,
        points_spent
    };
};

/**
 * Validates that no more than 1 race ability is selected
 */
export const validateRaceAbilities = (abilities: Ability[]): ValidationResult => {
    const race_abilities = abilities.filter(
        (ability) => ability.type === 'race' && ability.races.length > 0
    );

    const count = race_abilities.length;

    if (count > NUM_RACE_ABILITIES) {
        return {
            is_valid: false,
            count,
            error: `Non puoi selezionare più di ${NUM_RACE_ABILITIES} abilità di razza (selezionate: ${count})`
        };
    }

    return {
        is_valid: true,
        count
    };
};

/**
 * Validates that common abilities don't exceed the maximum points allowed
 */
export const validateCommonAbilitiesPoints = (
    abilities: Ability[],
    character_abilities: Ability[]
): ValidationResult => {
    const common_abilities = abilities.filter(
        (ability) => isAbilityCommon(ability)
    );

    const points_spent = calculateCommonAbilitiesCost(common_abilities, character_abilities);

    if (points_spent > POINTS_TO_SPEND_ABILITIES) {
        return {
            is_valid: false,
            points_spent,
            error: `Non puoi spendere più di ${POINTS_TO_SPEND_ABILITIES} PX per le abilità comuni (spesi: ${points_spent})`
        };
    }

    return {
        is_valid: true,
        points_spent
    };
};

/**
 * Validates that flaws meet the minimum points required
 */
export const validateFlawsPoints = (abilities: Ability[]): ValidationResult => {
    const flaws = abilities.filter((ability) => ability.type === 'flaw');

    const points_spent = flaws.reduce((sum, ability) => {
        return sum + ability.cost;
    }, 0);

    if (points_spent < MIN_POINTS_TO_SPEND_FLAWS) {
        return {
            is_valid: false,
            points_spent,
            error: `Devi prendere almeno ${MIN_POINTS_TO_SPEND_FLAWS} punti sfiga (attuali: ${points_spent})`
        };
    }

    return {
        is_valid: true,
        points_spent
    };
};

/**
 * Translates character race names from English to Italian
 */
export const translateRace = (race: string): string => {
    const race_map: Record<string, string> = {
        "human": "umano",
        "vampire": "vampiro",
        "gifted": "gifted",
        "shifter": "shifter",
    };

    return race_map[race.toLowerCase()] || race;
};

/**
 * Translates character sub_race names from English to Italian
 */
export const translateSubRace = (sub_race: string): string => {
    const sub_race_map: Record<string, string> = {
        "incubus": "incubo",
        "succubus": "succubo",
        "ancestral": "ancestrale",
        "ascetic": "ascetico",
        "hyena": "iena",
        "wolf": "lupo",
        "panther": "pantera",
        "naga": "naga",
    };

    return sub_race_map[sub_race.toLowerCase()] || sub_race;
};

/** 
 * Deduces the character's networth based on their abilities
 */
export const deduceNetworth = (abilities: AbilitiesByType): Networth => {
    const nullatente_ability = abilities.flaws.find(ability => ability.id === ABILITY_ID_NULLATENENTE);
    if (nullatente_ability) return NetworthDisadvantaged;

    const patrimonio_ability = abilities.common.find(ability => ability.id === ABILITY_ID_PATRIMONIO);
    if (!patrimonio_ability) return NetworthMediumClass;

    switch (patrimonio_ability.level) {
        case 1:
            return NetworthWealthy;
        case 2:
            return NetworthRich;
        case 3:
            return NetworthMagnate;
    }

    return NetworthMediumClass
};

/**
 * Gets the information for the character's XP spending cooldown
 * @param character 
 * @returns CooldownInfo
 */
export const getCooldownInfo = (character: PrivateCharacter): CooldownInfo => {
    if (!character.last_xp_spent_at || character.status === STATUS_DRAFT) {
        return {
            is_active: false,
            days_remaining: 0,
            next_available_date: null
        };
    }

    const last_spent = new Date(character.last_xp_spent_at);
    const now = new Date();
    const days_since_last_spend = Math.floor((now.getTime() - last_spent.getTime()) / (1000 * 60 * 60 * 24));
    const days_remaining = Math.max(0, COOLDOWN_DAYS - days_since_last_spend);

    const next_available = new Date(last_spent);
    next_available.setDate(next_available.getDate() + COOLDOWN_DAYS);

    return {
        is_active: days_remaining > 0,
        days_remaining,
        next_available_date: days_remaining > 0 ? next_available : null
    };
};

/**
 * Checks if two skill sets are different
 * @param set1 
 * @param set2 
 * @returns boolean
 */
export const skillSetsAreDifferent = (set1: SkillsSet, set2: SkillsSet): boolean => {
    const skill_names: (keyof SkillsSet)[] = Object.keys(set1).map(skill => (skill as keyof SkillsSet));

    for (const skill_name of skill_names) {
        if (set1[skill_name] !== set2[skill_name]) {
            return true;
        }
    }

    return false;
}

/**
 * Calculates how many XP were spent on a modification
 * @param old_abilities
 * @param new_abilities
 * @param old_skillset
 * @param new_skillset
 * @returns number
 */
export const calculateXpSpent = (
    old_abilities: AbilitiesByType,
    new_abilities: AbilitiesByType,
    old_skillset: SkillsSet,
    new_skillset: SkillsSet,
): number => {
    let total_cost = 0;

    // Calculate cost for skill changes
    const skill_names: (keyof SkillsSet)[] = Object.keys(new_skillset).map(skill => (skill as keyof SkillsSet));
    for (const skill_name of skill_names) {
        const old_value = old_skillset[skill_name].value;
        const new_value = new_skillset[skill_name].value;
        const difference = new_value - old_value;

        // Only count increases (players can only increase skills)
        if (difference > 0) {
            total_cost += difference * SKILL_EDIT_COST;
        }
    }

    // Calculate cost for common abilities changes
    const old_common_map = new Map<number, Ability>();
    for (const ability of old_abilities.common) {
        old_common_map.set(ability.id, ability);
    }

    for (const new_ability of new_abilities.common) {
        const old_ability = old_common_map.get(new_ability.id);

        if (!old_ability) {
            // New ability added - pay full cost
            total_cost += calculateAbilityCost(new_ability.level || 1);
        } else if (old_ability.level !== new_ability.level) {
            // Ability upgraded - pay incremental cost
            const old_level = old_ability.level || 1;
            const new_level = new_ability.level || 1;

            if (new_level > old_level) {
                // Pay the difference between cumulative costs
                const old_cost = calculateAbilityCost(old_level);
                const new_cost = calculateAbilityCost(new_level);
                total_cost += new_cost - old_cost;
            }
        }
    }

    // Calculate cost for race abilities changes
    const old_race_ids = new Set(old_abilities.race.map(a => a.id));
    for (const new_race_ability of new_abilities.race) {
        if (!old_race_ids.has(new_race_ability.id)) {
            // New race ability added
            total_cost += RACE_ABILITIES_COST;
        }
    }

    // Ignore race_at_birth (never change) and flaws (managed by MASTER/ADMIN only)

    return total_cost;
}

/**
 * Validates that only one purchase type is made (for post-approval XP spending)
 * @param old_abilities
 * @param new_abilities
 * @param old_skillset
 * @param new_skillset
 * @returns ValidationResult
 */
export const validateSinglePurchase = (
    old_abilities: AbilitiesByType,
    new_abilities: AbilitiesByType,
    old_skillset: SkillsSet,
    new_skillset: SkillsSet,
): ValidationResult => {
    let purchase_count = 0;
    const purchases: string[] = [];

    // Check skill increases
    const skill_names: (keyof SkillsSet)[] = Object.keys(new_skillset).map(skill => (skill as keyof SkillsSet));
    for (const skill_name of skill_names) {
        const old_value = old_skillset[skill_name];
        const new_value = new_skillset[skill_name];

        if (new_value > old_value) {
            purchase_count++;
            purchases.push(`Aumento caratteristica (${skill_name})`);
        }
    }

    // Check new race abilities
    const old_race_ids = new Set(old_abilities.race.map(a => a.id));
    for (const new_race_ability of new_abilities.race) {
        if (!old_race_ids.has(new_race_ability.id)) {
            purchase_count++;
            purchases.push(`Nuova abilità di razza (${new_race_ability.name})`);
        }
    }

    // Check common abilities (new and upgrades)
    const old_common_map = new Map<number, Ability>();
    for (const ability of old_abilities.common) {
        old_common_map.set(ability.id, ability);
    }

    for (const new_ability of new_abilities.common) {
        const old_ability = old_common_map.get(new_ability.id);

        if (!old_ability) {
            // New common ability
            purchase_count++;
            purchases.push(`Nuova abilità comune (${new_ability.name})`);
        } else if (old_ability.level !== new_ability.level) {
            const old_level = old_ability.level || 1;
            const new_level = new_ability.level || 1;

            if (new_level > old_level) {
                // Upgraded common ability
                purchase_count++;
                purchases.push(`Potenziamento abilità comune (${new_ability.name})`);
            }
        }
    }

    if (purchase_count > 1) {
        return {
            is_valid: false,
            error: `Puoi fare solo un acquisto per volta. Acquisti rilevati: ${purchases.join(', ')}`
        };
    }

    return {
        is_valid: true
    };
}

/**
 * Checks if a character is approved and can access chat locations
 */
export const isCharacterApproved = (character: PrivateCharacter | null): boolean => {
    if (!character) return false;
    return character.status === STATUS_APPROVED;
};

/**
 * Translations for character status (English to Italian, for display)
 */
export const STATUS_TRANSLATIONS: Record<string, string> = {
    "draft": "Bozza",
    "pending_approval": "Da approvare",
    "approved": "Approvato",
    "canceled": "Annullato",
    "deleted": "Eliminato",
};

/**
 * Translations for character status (English to Italian lowercase, for search)
 */
export const STATUS_ENGLISH_TO_ITALIAN_SEARCH: Record<string, string> = {
    "draft": "bozza",
    "pending_approval": "in attesa di approvazione",
    "approved": "approvato",
    "canceled": "annullato",
    "deleted": "eliminato",
};

/**
 * Translations for races (Italian to English for DB queries)
 */
export const RACE_TO_ENGLISH: Record<string, string> = {
    "umano": "human",
    "vampiro": "vampire",
    "gifted": "gifted",
    "shifter": "shifter",
};

/**
 * Translations for sub-races (Italian to English for DB queries)
 */
export const SUB_RACE_TO_ENGLISH: Record<string, string> = {
    "incubo": "incubus",
    "succube": "succubus",
    "ancestrale": "ancestral",
    "ascetico": "ascetic",
    "iena": "hyena",
    "lupo": "wolf",
    "pantera": "panther",
    "naga": "naga",
};

/**
 * Maps UI column names to database field names
 */
export const COLUMN_TO_DB_FIELD: Record<string, string> = {
    "name": "name",
    "race": "race",
    "sub_race": "sub_race",
    "role": "role",
    "status": "status",
    "available_to_play": "available_to_play",
};

/**
 * Translates status label from Italian to English for DB queries
 */
export const translateStatusToEnglish = (status_label: string): string | null => {
    const status_map: Record<string, string> = {
        "bozza": "draft",
        "in attesa di approvazione": "pending_approval",
        "approvato": "approved",
        "annullato": "canceled",
        "eliminato": "deleted",
    };

    return status_map[status_label.toLowerCase()] || null;
};
