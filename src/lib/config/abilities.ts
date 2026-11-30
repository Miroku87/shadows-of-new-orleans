import type { Ability, AbilityLevel } from "$lib/types/ability";

export const ABILITY_ID_PATRIMONIO: number = 19;
export const ABILITY_ID_NULLATENENTE: number = 77;
export const ABILITY_ID_PERCEPTION: number = -1;
export const ABILITY_ID_WILD_MAGIC: number = -2;

export const COMMON_ABILITY_LEVEL_BONUS: Record<AbilityLevel, number> = {
    "base": 1,
    "medium": 2,
    "expert": 3,
    1: 1,
    2: 2,
    3: 3,
};

export const PERCEPTION: Ability = {
    id: ABILITY_ID_PERCEPTION,
    name: "Percezione",
    type: "common",
    use_type: "active",
    races: [],
    sub_races: [],
    description: "Permette di individuare dettagli nell'ambiente circostante, notare movimenti sospetti o percepire pericoli imminenti.",
    cost: 0,
    is_upgradable: false,
    is_active: true,
    skills_modified: ["intelligence"]
}