import type { PrivateCharacter, CooldownInfo } from "$lib/types/character";
import { ROLE_MASTER, ROLE_ADMIN } from "$lib/types/character";
import { getCooldownInfo } from "$lib/utils/character";

export type CharacterField =
    | "race"
    | "sub_race"
    | "skills"
    | "skill_bonuses"
    | "common_abilities"
    | "race_abilities"
    | "race_birth_abilities"
    | "flaws"
    | "profile_image"
    | "profile_thumbnail"
    | "public_background"
    | "private_background"
    | "public_master_notes"
    | "private_master_notes"
    | "experience"
    | "owned_items"
    | "is_approved"
    | "role"
    | "player_birthday"
    | "name"
    | "networth"
    | "hair_color"
    | "eyes_color"
    | "height"
    | "apparent_age";

export type CharacterSection =
    | "basic_info"
    | "race_selection"
    | "skills"
    | "skill_bonuses"
    | "abilities"
    | "backgrounds"
    | "private_background"
    | "master_section";

/**
 * Manages character editing permissions based on logged user and character context
 * Instantiable class with reactive state
 */
export class CharacterPermissionsManager {
    logged_character = $state<PrivateCharacter>() as PrivateCharacter;
    character_to_edit = $state<PrivateCharacter>() as PrivateCharacter;

    constructor(logged_character: PrivateCharacter, character_to_edit: PrivateCharacter) {
        this.logged_character = logged_character;
        this.character_to_edit = character_to_edit;
    }

    // Reactive derived properties for internal use
    private user_role = $derived(this.logged_character.role);
    private is_owner = $derived(this.logged_character.id === this.character_to_edit.id);
    private is_admin = $derived(this.user_role === ROLE_ADMIN);
    private is_master = $derived(this.user_role === ROLE_MASTER || this.is_admin);
    private is_draft = $derived(this.character_to_edit.status === 'draft');
    private is_approved = $derived(this.character_to_edit.status === 'approved');

    /**
     * Cooldown information for XP spending
     */
    public cooldown_info = $derived(getCooldownInfo(this.character_to_edit));

    /**
     * Checks if a specific field can be modified
     */
    canModifyField = (field: CharacterField): boolean => {
        // Admin-only fields
        if (field === "role") {
            return this.is_admin;
        }

        // Master and Admin fields
        const master_fields: CharacterField[] = [
            "public_master_notes",
            "private_master_notes",
            "experience",
            "owned_items",
            "is_approved",
            "player_birthday",
            "name",
            "networth"
        ];
        if (master_fields.includes(field)) {
            return this.is_master;
        }

        // Always editable by owner, master, admin
        const always_editable: CharacterField[] = [
            "profile_image",
            "profile_thumbnail",
            "public_background",
            "hair_color",
            "eyes_color",
            "height",
            "apparent_age",
        ];
        if (always_editable.includes(field)) {
            return this.is_owner || this.is_master;
        }

        // Race and sub_race: only in draft mode for owners, always for admins (not masters)
        if (field === "race" || field === "sub_race") {
            if (this.is_admin) return true;
            return this.is_owner && this.is_draft;
        }

        // Skills, common abilities, and race abilities: draft mode or post-approval with experience
        if (field === "skills" || field === "common_abilities" || field === "race_abilities") {
            if (this.is_master) return true;
            return this.is_owner && (this.is_draft || this.is_approved);
        }

        // Skill bonuses: owner can edit their own, master can edit any
        if (field === "skill_bonuses") {
            return this.is_owner || this.is_master;
        }

        // Birth abilities and flaws: only in draft for owners, always for masters
        if (field === "race_birth_abilities" || field === "flaws") {
            if (this.is_master) return true;
            return this.is_owner && this.is_draft;
        }

        // Private background: only in draft for owners, always for masters
        if (field === "private_background") {
            if (this.is_master) return true;
            return this.is_owner && this.is_draft;
        }

        return false;
    };

    /**
     * Checks if a section should be visible
     */
    isSectionVisible = (section: CharacterSection): boolean => {
        switch (section) {
            case "basic_info":
            case "backgrounds":
                return true;
            case "private_background":
                return this.canModifyField("private_background");

            case "master_section":
                return this.is_master;

            case "race_selection":
                return this.canModifyField("race");

            case "skills":
                return this.canModifyField("skills");

            case "skill_bonuses":
                return this.canModifyField("skill_bonuses");

            case "abilities":
                return (
                    this.canModifyField("common_abilities") ||
                    this.canModifyField("race_abilities") ||
                    this.canModifyField("flaws")
                );

            default:
                return false;
        }
    };

    /**
     * Gets all editable fields for the current context
     */
    getEditableFields = (): CharacterField[] => {
        const all_fields: CharacterField[] = [
            "race",
            "sub_race",
            "skills",
            "common_abilities",
            "race_abilities",
            "race_birth_abilities",
            "flaws",
            "profile_image",
            "profile_thumbnail",
            "public_background",
            "private_background",
            "public_master_notes",
            "private_master_notes",
            "experience",
            "owned_items",
            "is_approved",
            "role",
            "player_birthday",
            "name",
            "networth",
            "hair_color",
            "eyes_color",
            "height",
            "apparent_age"
        ];

        return all_fields.filter((field) => this.canModifyField(field));
    };

    /**
     * Gets visibility for all sections
     */
    getVisibleSections = (): CharacterSection[] => {
        const all_sections: CharacterSection[] = [
            "basic_info",
            "race_selection",
            "skills",
            "abilities",
            "backgrounds",
            "master_section"
        ];

        return all_sections.filter((section) => this.isSectionVisible(section));
    };

    /**
     * Checks if abilities of a specific type can be modified
     */
    canModifyAbilityType = (
        ability_type: "race_birth" | "race_choice" | "common" | "flaws"
    ): boolean => {
        switch (ability_type) {
            case "race_birth":
                return this.canModifyField("race_birth_abilities");
            case "race_choice":
                return this.canModifyField("race_abilities");
            case "common":
                return this.canModifyField("common_abilities");
            case "flaws":
                return this.canModifyField("flaws");
            default:
                return false;
        }
    };

    /**
     * Checks if logged user is admin
     */
    isAdmin = $derived(this.is_admin);

    /**
     * Checks if logged user is master or admin
     */
    isMaster = $derived(this.is_master);

    /**
     * Checks if character modifications with experience are allowed
     * Master/Admin can always modify, Players only when cooldown is not active
     */
    canModifyWithExperience = (): boolean => {
        // Master/Admin can always modify
        if (this.is_master) return true;

        // Players can modify only if cooldown is not active
        return !this.cooldown_info.is_active;
    };
}
