// Chat presence
export * from './chat_presence';

// Chat export
export * from './chat_export';

// Chat rate limiting
export * from './chat_rate_limiting';

// Private messaging
export * from './private_messaging';

// Password reset
export * from './password_reset';

// Message delimiters
export * from './message_delimiters';

export const CHAT_WEBSOCKET_URL: string = import.meta.env.VITE_CHAT_WEBSOCKET_URL || 'wss://localhost';

export const API_REQ_PER_PAGE: number = import.meta.env.VITE_API_REQ_PER_PAGE || 50;
export const API_MAX_RETRIES: number = import.meta.env.VITE_API_MAX_RETRIES || 1;
export const USE_MOCKED_DATA: boolean = import.meta.env.VITE_USE_MOCKED_DATA === 'true' || false;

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

// Font size mapping; Cormorant Upright draws small, so reading text never goes below 16px
export const FONT_SIZE_MAP = {
    small: "1rem", // 16px
    medium: "1.125rem", // 18px (default)
    large: "1.25rem" // 20px
};

// Dice types available for rolls
export const DICE_TYPES = [4, 6, 8, 10, 12, 20, 100] as const;
export type DiceType = typeof DICE_TYPES[number];
export const DEFAULT_DICE_SIDES = 10;