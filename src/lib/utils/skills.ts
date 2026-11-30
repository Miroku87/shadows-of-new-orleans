

/**
 * Translates skill names from English to Italian
 */
export const SKILL_LABELS: Record<string, string> = {
    strength: "forza",
    dexterity: "destrezza",
    constitution: "costituzione",
    intelligence: "intelligenza",
    temperament: "tempra",
    charisma: "carisma",
    spark: "scintilla",
};

/**
 * Abbreviations for skill names (uppercase for display in dice rolls)
 */
export const SKILL_ABBREVIATIONS: Record<string, string> = {
    strength: "FOR",
    dexterity: "DES",
    constitution: "COS",
    intelligence: "INT",
    temperament: "TEM",
    charisma: "CAR",
    spark: "SCI",
};

/**
 * Abbreviations translation for skill names
 */
export const SKILL_ABBREVIATIONS_TRANSLATION: Record<string, string> = {
    FOR: "strength",
    DES: "dexterity",
    COS: "constitution",
    INT: "intelligence",
    TEM: "temperament",
    CAR: "charisma",
    SCI: "spark",
};

/**
 * Valid skill keys for characteristic rolls
 */
export const VALID_SKILL_KEYS = [
    'strength',
    'dexterity',
    'constitution',
    'intelligence',
    'temperament',
    'charisma',
    'spark'
] as const;

export type ValidSkillKey = typeof VALID_SKILL_KEYS[number];

/**
 * Type guard to check if a string is a valid skill key
 */
export const isValidSkillKey = (key: string): key is ValidSkillKey => {
    return VALID_SKILL_KEYS.includes(key as ValidSkillKey);
};