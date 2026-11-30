// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import type {
	AbilitiesByType,
	Ability,
	AbilityDuration,
	AbilityRequirements,
	AbilitySkillRequirement
} from '$lib/types/ability';
import type {
	abilities,
	ability_races,
	ability_sub_races,
	ability_skills_modified,
	ability_requirements
} from '../schema';

/**
 * Drizzle select types for ability data with relations
 */
export type AbilityWithRelations = typeof abilities.$inferSelect & {
	races: Array<typeof ability_races.$inferSelect>;
	sub_races: Array<typeof ability_sub_races.$inferSelect>;
	skills_modified: Array<typeof ability_skills_modified.$inferSelect>;
	requirements: Array<typeof ability_requirements.$inferSelect>;
};

/**
 * Maps ability duration data to AbilityDuration object
 */
export function mapAbilityDuration(ability: typeof abilities.$inferSelect): AbilityDuration | undefined {
	if (!ability.duration_turns && !ability.duration_hours) {
		return undefined;
	}

	return {
		turns: ability.duration_turns || 0,
		type: ability.duration_type || 'combat',
		hours: ability.duration_hours || undefined
	};
}

/**
 * Maps ability requirements data to AbilityRequirements object
 */
export function mapAbilityRequirements(
	requirements: Array<typeof ability_requirements.$inferSelect>
): AbilityRequirements | undefined {
	if (requirements.length === 0) {
		return undefined;
	}

	const mapped_requirements: AbilityRequirements = {};
	const skill_requirements: AbilitySkillRequirement[] = [];
	const ability_requirements: string[] = [];

	for (const req of requirements) {
		if (req.requirement_type === 'skills' && req.requirement_key && req.min_value !== null) {
			skill_requirements.push({
				skill: req.requirement_key,
				min_value: req.min_value
			});
		} else if (req.requirement_type === 'abilities' && req.requirement_key) {
			ability_requirements.push(req.requirement_key);
		}
	}

	if (skill_requirements.length > 0) {
		mapped_requirements.skills = skill_requirements;
	}
	if (ability_requirements.length > 0) {
		mapped_requirements.abilities = ability_requirements;
	}

	return Object.keys(mapped_requirements).length > 0 ? mapped_requirements : undefined;
}

/**
 * Maps ability races data to string array
 */
export function mapAbilityRaces(races: Array<typeof ability_races.$inferSelect>): string[] {
	return races.map(race => race.race);
}

/**
 * Maps ability sub_races data to string array
 */
export function mapAbilitySubRaces(sub_races: Array<typeof ability_sub_races.$inferSelect>): string[] {
	return sub_races.map(sub_race => sub_race.sub_race);
}

/**
 * Maps ability skills modified data to string array
 */
export function mapAbilitySkillsModified(
	skills_modified: Array<typeof ability_skills_modified.$inferSelect>
): string[] | undefined {
	if (skills_modified.length === 0) {
		return undefined;
	}
	return skills_modified.map(skill => skill.skill_name);
}

/**
 * Maps ability data with relations to full Ability object
 */
export function mapToFullAbility(ability_data: AbilityWithRelations): Ability {
	const duration = mapAbilityDuration(ability_data);
	const requirements = mapAbilityRequirements(ability_data.requirements);
	const races = mapAbilityRaces(ability_data.races);
	const sub_races = mapAbilitySubRaces(ability_data.sub_races);
	const skills_modified = mapAbilitySkillsModified(ability_data.skills_modified);

	return {
		id: ability_data.id,
		name: ability_data.name,
		type: ability_data.type,
		use_type: ability_data.use_type,
		races,
		sub_races,
		description: ability_data.description,
		cost: ability_data.cost || 0,
		is_upgradable: ability_data.is_upgradable !== false, // Default to true unless explicitly false
		is_active: ability_data.is_active !== false, // Default to true unless explicitly false
		skills_modified,
		duration,
		requirements
	};
}

/**
 * Maps array of ability data to array of Ability objects
 */
export function mapToFullAbilities(abilities_data: AbilityWithRelations[]): Ability[] {
	return abilities_data.map(mapToFullAbility);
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