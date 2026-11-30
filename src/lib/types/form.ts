
import type { Ability, AbilityLevel } from "./ability";

export type SelectInputOption = {
    value: any;
    text: string;
};

/** Mode for ability purchase component */
export type AbilityPurchaseMode = 'readonly' | 'single_cost' | 'tiered_cost';

/** Action types for ability purchase events */
export type AbilityPurchaseAction = 'add' | 'remove' | 'upgrade' | 'downgrade';

/** Event payload for ability purchase changes */
export type AbilityPurchaseEvent = {
    ability: Ability;
    action: AbilityPurchaseAction;
    level?: AbilityLevel;
    px_delta: number; // negative for spending, positive for refund
};

/** Permissions for ability purchase operations - supports both boolean and function for granular control */
export type AbilityPurchasePermissions = {
    can_add: boolean | ((ability: Ability) => boolean);
    can_remove: boolean | ((ability: Ability) => boolean);
    can_upgrade: boolean | ((ability: Ability) => boolean);
    can_downgrade: boolean | ((ability: Ability) => boolean);
};

/** Validation state for an ability */
export type AbilityValidationState = {
    is_valid: boolean;
    reason?: string;
};

/** Purchase types for experience spending limitation */
export type PurchaseType = 'stat_increase' | 'race_ability' | 'common_ability_new' | 'common_ability_upgrade';

/** Details about a pending purchase */
export type PurchaseDetails = {
    type: PurchaseType;
    /** For stat_increase: skill name */
    skill_name?: string;
    /** For abilities: ability ID */
    ability_id?: number;
    /** For abilities: ability name for display */
    ability_name?: string;
    /** Cost in XP */
    cost: number;
};