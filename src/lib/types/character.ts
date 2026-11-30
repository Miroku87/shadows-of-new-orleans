// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-02-19
//

import type { AbilitiesByType } from "./ability"
import type { ActivityStatus } from "$lib/config/chat_presence"

/*
 * CharacterStatus represents the possible statuses of a character
 */
export type CharacterStatus = 'draft' | 'pending_approval' | 'approved' | 'canceled' | 'deleted'

// CharacterStatus possible values
export const STATUS_DRAFT: CharacterStatus = 'draft'
export const STATUS_PENDING_APPROVAL: CharacterStatus = 'pending_approval'
export const STATUS_APPROVED: CharacterStatus = 'approved'
export const STATUS_CANCELED: CharacterStatus = 'canceled'
export const STATUS_DELETED: CharacterStatus = 'deleted'

/*
 * Role represents the possible roles a character can have
 */
export type Role = string

// Role possible values
export const ROLE_PLAYER: Role = "player"
export const ROLE_MASTER: Role = "master"
export const ROLE_ADMIN: Role = "admin"


// Networth represents the character's economic status
export type Networth = string

// Networth possible values
export const NetworthDisadvantaged: Networth = "svantaggiato"
export const NetworthMediumClass: Networth = "borghese"
export const NetworthWealthy: Networth = "benestante"
export const NetworthRich: Networth = "facoltoso"
export const NetworthMagnate: Networth = "magnate"


/*
 * SkillWithBonus represents a skill with its base value and bonus
 */
export interface SkillWithBonus {
    value: number;       // Base value from character_skills table
    bonus: number;       // Bonus from character_skills_bonuses table
    total: number;       // value + bonus (calculated)
}

/*
 * SkillsConfig represents skill configuration values (used in constants and tests)
 */
export interface SkillsConfig {
    strength: number;
    dexterity: number;
    constitution: number;
    intelligence: number;
    temperament: number;
    charisma: number;
    spark: number;
}

/*
 * SkillsSet represents the basic attributes of a character with bonuses
 */
export interface SkillsSet {
    strength: SkillWithBonus;
    dexterity: SkillWithBonus;
    constitution: SkillWithBonus;
    intelligence: SkillWithBonus;
    temperament: SkillWithBonus;
    charisma: SkillWithBonus;
    spark: SkillWithBonus;
}

/*
 * Item represents an item owned by a character
 */
export interface Item {
    id: number;
    name: string;
    description: string;
    type: string;
    quantity: number;
    is_consumable: boolean;
}

/*
 * MinimalCharacter holds minimal information about a character
 */
export interface MinimalCharacter {
    id: number;
    name: string;
}

/**
 * Lightweight character data used for caching (avatars, name lookups)
 */
export interface CachedCharacter extends MinimalCharacter {
    profile_thumbnail: string | null;
    role: Role;
}

/*
 * PublicCharacter represents the publicly visible information about a character
 */
export interface PublicCharacter extends MinimalCharacter {
    role: Role;
    is_master: boolean;
    is_admin: boolean;
    available_to_play: boolean;
    profile_image: string | null;
    profile_thumbnail: string | null;
    public_background: string | null;
    status: CharacterStatus;
    race: string | null;
    sub_race: string | null;
    hair_color: string | null;
    eyes_color: string | null;
    height: number | null;
    real_age: number;
    apparent_age: number | null;
    public_master_notes: string | null;
    experience: number;
    skills_set: SkillsSet;
    abilities: AbilitiesByType;
    owned_items: Item[];
}

/*
 * PrivateCharacter extends PublicCharacter with private information
 */
export interface PrivateCharacter extends PublicCharacter {
    email: string;
    private_background: string | null;
    networth: Networth;
    private_master_notes: string | null;
    last_login_at: Date | null;
    last_xp_spent_at: Date | null;
    created_at: Date;
    updated_at: Date;
}

/*
 * AuthCharacter holds minimal data needed for authentication
 */
export interface AuthCharacter {
    id: number;
    email: string;
    password: string;
}

/*
 * CreateCharacterRequest holds the information to create a new character
 */
export interface CreateCharacterRequest {
    email: string;
    password: string;
    agreement_accepted: boolean;
    name: string;
}

/**
 * CharacterUpdateData holds the information to update character fields
 */
export interface CharacterUpdateData {
    name?: string;
    email?: string;
    role?: Role;
    race?: string | null;
    sub_race?: string | null;
    profile_image?: string | null;
    profile_thumbnail?: string | null;
    hair_color?: string | null;
    eyes_color?: string | null;
    height?: number | null;
    real_age?: number;
    apparent_age?: number | null;
    networth?: Networth;
    public_background?: string | null;
    private_background?: string | null;
    public_master_notes?: string | null;
    private_master_notes?: string | null;
    experience?: number;
    status?: CharacterStatus;
    last_xp_spent_at?: Date | null;
    updated_at?: Date;
    skill_bonuses?: Record<string, number>;
}

export interface CooldownInfo {
    is_active: boolean;
    days_remaining: number;
    next_available_date: Date | null;
}

/**
 * CharacterListParams holds parameters for filtering, sorting and paginating characters list
 */
export interface CharacterListParams {
    search?: string;
    order_by?: 'name' | 'race' | 'sub_race' | 'role' | 'status' | 'available_to_play';
    order_direction?: 'asc' | 'desc';
    limit?: number;
    offset?: number;
}

/**
 * CharacterActivityInfo holds the activity status of a character
 */
export interface CharacterActivityInfo {
    character_id: number;
    activity_status: ActivityStatus;
}

/**
 * PaginatedCharactersResponse holds the paginated response for characters list
 */
export interface PaginatedCharactersResponse {
    characters: PublicCharacter[] | PrivateCharacter[];
    total_count: number;
    page: number;
    page_size: number;
    character_activity_statuses: CharacterActivityInfo[];
}

/**
 * CharacterLocation holds location data for a character
 */
export interface CharacterLocation {
    location_id: number;
    location_name: string;
    last_activity_at: Date;
}

/**
 * PublicCharacter with location data
 */
export interface PublicCharacterWithLocation extends PublicCharacter {
    current_location: CharacterLocation | null;
}

/**
 * PrivateCharacter with location data
 */
export interface PrivateCharacterWithLocation extends PrivateCharacter {
    current_location: CharacterLocation | null;
}