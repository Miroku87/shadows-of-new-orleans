// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import {
	type PublicCharacter,
	type PrivateCharacter,
	type SkillsSet,
	type Item,
	type Role,
	type Networth,
	type CharacterStatus,
	ROLE_ADMIN,
	ROLE_MASTER
} from '$lib/types/character';
import type { Ability, AbilitiesByType, AbilityType, AbilityUseType } from '$lib/types/ability';
import type { characters, character_skills, character_skills_bonuses, character_items, ability_skills_modified } from '../schema';
import { mapAbilitySkillsModified } from './ability_mapper';

/**
 * Drizzle select types for character data
 */
export type CharacterWithRelations = typeof characters.$inferSelect & {
	skills: Array<typeof character_skills.$inferSelect>;
	items: Array<typeof character_items.$inferSelect>;
};

/**
 * Maps character skills array to SkillsSet object with bonuses
 */
export function mapCharacterSkills(
	skills_data: Array<typeof character_skills.$inferSelect>,
	bonuses_data: Array<typeof character_skills_bonuses.$inferSelect>
): SkillsSet {
	// Initialize with default values
	const skills: SkillsSet = {
		strength: { value: 0, bonus: 0, total: 0 },
		dexterity: { value: 0, bonus: 0, total: 0 },
		constitution: { value: 0, bonus: 0, total: 0 },
		intelligence: { value: 0, bonus: 0, total: 0 },
		temperament: { value: 0, bonus: 0, total: 0 },
		charisma: { value: 0, bonus: 0, total: 0 },
		spark: { value: 0, bonus: 0, total: 0 }
	};

	// Map base values
	for (const skill of skills_data) {
		switch (skill.skill_name) {
			case 'strength':
				skills.strength.value = skill.value;
				break;
			case 'dexterity':
				skills.dexterity.value = skill.value;
				break;
			case 'constitution':
				skills.constitution.value = skill.value;
				break;
			case 'intelligence':
				skills.intelligence.value = skill.value;
				break;
			case 'temperament':
				skills.temperament.value = skill.value;
				break;
			case 'charisma':
				skills.charisma.value = skill.value;
				break;
			case 'spark':
				skills.spark.value = skill.value;
				break;
		}
	}

	// Map bonuses (if they exist)
	for (const bonus of bonuses_data) {
		switch (bonus.skill_name) {
			case 'strength':
				skills.strength.bonus = bonus.bonus;
				break;
			case 'dexterity':
				skills.dexterity.bonus = bonus.bonus;
				break;
			case 'constitution':
				skills.constitution.bonus = bonus.bonus;
				break;
			case 'intelligence':
				skills.intelligence.bonus = bonus.bonus;
				break;
			case 'temperament':
				skills.temperament.bonus = bonus.bonus;
				break;
			case 'charisma':
				skills.charisma.bonus = bonus.bonus;
				break;
			case 'spark':
				skills.spark.bonus = bonus.bonus;
				break;
		}
	}

	// Calculate totals
	for (const key of Object.keys(skills) as (keyof SkillsSet)[]) {
		skills[key].total = skills[key].value + skills[key].bonus;
	}

	return skills;
}

/**
 * Maps character items array to Item objects
 */
export function mapCharacterItems(items: Array<typeof character_items.$inferSelect>): Item[] {
	return items.map(item => ({
		id: item.id,
		name: item.name,
		description: item.description || '',
		type: item.type || '',
		quantity: item.quantity || 1,
		is_consumable: item.is_consumable || false
	}));
}

/**
 * Maps character ability data to Ability objects with level and skills_modified
 * Note: This creates partial Ability objects with only essential fields for character context
 */
export function mapCharacterAbilities(
	abilities: Array<{
		id: number;
		name: string;
		description: string;
		type: AbilityType;
		use_type: AbilityUseType;
		cost: number | null;
		is_upgradable: boolean | null;
		is_active: boolean;
		level: number | null;
	}>,
	skills_modified_data: Array<typeof ability_skills_modified.$inferSelect>
): Ability[] {
	return abilities.map(ability => {
		const ability_skills_modified = skills_modified_data.filter(sm => sm.ability_id === ability.id);
		const skills_modified = mapAbilitySkillsModified(ability_skills_modified);

		return {
			id: ability.id,
			name: ability.name,
			description: ability.description,
			type: ability.type,
			use_type: ability.use_type,
			races: [],
			sub_races: [],
			cost: ability.cost ?? 0,
			is_upgradable: ability.is_upgradable ?? false,
			is_active: ability.is_active,
			level: ability.level ?? undefined,
			skills_modified
		};
	});
}

/**
 * Groups character abilities by type
 */
export function groupAbilitiesByType(abilities: Ability[]): AbilitiesByType {
	return {
		race_at_birth: abilities.filter(a => a.type === 'race_at_birth'),
		race: abilities.filter(a => a.type === 'race'),
		common: abilities.filter(a => a.type === 'common'),
		flaws: abilities.filter(a => a.type === 'flaw')
	};
}

/**
 * Maps character data to PublicCharacter object
 */
export function mapToPublicCharacter(
	character: typeof characters.$inferSelect,
	skills: SkillsSet,
	abilities: AbilitiesByType,
	items: Item[]
): PublicCharacter {
	return {
		id: character.id,
		name: character.name,
		role: character.role as Role,
		is_admin: character.role as Role === ROLE_ADMIN,
		is_master: character.role as Role === ROLE_ADMIN || character.role as Role === ROLE_MASTER,
		available_to_play: character.available_to_play || false,
		race: character.race,
		sub_race: character.sub_race || '',
		profile_image: character.profile_image || '',
		profile_thumbnail: character.profile_thumbnail || null,
		hair_color: character.hair_color || null,
		eyes_color: character.eyes_color || null,
		height: character.height || null,
		real_age: character.real_age,
		apparent_age: character.apparent_age || null,
		public_background: character.public_background || '',
		public_master_notes: character.public_master_notes || '',
		status: character.status as CharacterStatus,
		experience: character.experience || 0,
		skills_set: skills,
		abilities,
		owned_items: items
	};
}

/**
 * Maps character data to PrivateCharacter object
 */
export function mapToPrivateCharacter(
	character: typeof characters.$inferSelect,
	skills: SkillsSet,
	abilities: AbilitiesByType,
	items: Item[]
): PrivateCharacter {
	const public_character = mapToPublicCharacter(character, skills, abilities, items);

	return {
		...public_character,
		email: character.email,
		private_background: character.private_background || '',
		networth: character.networth as Networth,
		private_master_notes: character.private_master_notes,
		last_login_at: character.last_login_at || new Date(),
		created_at: character.created_at,
		updated_at: character.updated_at,
		last_xp_spent_at: character.last_xp_spent_at,
	};
}