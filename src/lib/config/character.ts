import type { SkillsSet, SkillsConfig } from "$lib/types/character";

export const COOLDOWN_DAYS = 30;

export const POINTS_TO_SPEND_SKILLS: Record<string, number> = {
    umano: 5,
    vampiro: 10,
    gifted: 10,
    shifter: 10
};
export const POINTS_TO_SPEND_ABILITIES = 400;
export const MIN_POINTS_TO_SPEND_FLAWS = 4;
export const NUM_RACE_ABILITIES = 1;

export const SKILL_EDIT_COST: number = 100;
export const RACE_ABILITIES_COST: number = 50;
export const COMMON_ABILITY_COST_BASE: number = 50;
export const COMMON_ABILITY_COST_MEDIUM: number = 70;
export const COMMON_ABILITY_COST_EXPERT: number = 100;

export const ITEM_TYPES: string[] = [
    "oggetto comune",
    "oggetto magico",
    "arma",
    "difesa",
    "pozione",
    "altro"
];

export const SUB_RACES: Record<string, string[]> = {
    "umano": [],
    "vampiro": ["incubo", "succubo"],
    "gifted": ["ancestrale", "ascetico"],
    "shifter": ["iena", "lupo", "pantera", "naga"],
};

export const MIN_SKILL_VALUE: number = 1;
export const MIN_SPARK_VALUE: number = 0;

export const INIT_SKILLS_VALUE: Record<string, SkillsConfig> = {
    umano: {
        strength: 5,
        dexterity: 5,
        constitution: 5,
        intelligence: 5,
        temperament: 5,
        charisma: 5,
        spark: 0
    },
    vampiro: {
        strength: 5,
        dexterity: 5,
        constitution: 5,
        intelligence: 5,
        temperament: 5,
        charisma: 5,
        spark: 1
    },
    shifter: {
        strength: 5,
        dexterity: 5,
        constitution: 5,
        intelligence: 5,
        temperament: 5,
        charisma: 5,
        spark: 1
    },
    gifted: {
        strength: 5,
        dexterity: 5,
        constitution: 5,
        intelligence: 5,
        temperament: 5,
        charisma: 5,
        spark: 1
    }
};

export const MAX_SKILLS_VALUE: Record<string, SkillsConfig> = {
    umano: {
        strength: 9,
        dexterity: 9,
        constitution: 9,
        intelligence: 9,
        temperament: 9,
        charisma: 9,
        spark: 1
    },
    vampiro: {
        strength: 9,
        dexterity: 10,
        constitution: 9,
        intelligence: 9,
        temperament: 9,
        charisma: 10,
        spark: 10
    },
    shifter: {
        strength: 10,
        dexterity: 9,
        constitution: 10,
        intelligence: 9,
        temperament: 9,
        charisma: 9,
        spark: 10
    },
    gifted: {
        strength: 9,
        dexterity: 9,
        constitution: 9,
        intelligence: 10,
        temperament: 10,
        charisma: 9,
        spark: 10
    }
};