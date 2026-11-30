// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import type { SanitizedAbilitySpecialString, SpecialStringMatch, ValidatedSpecialString } from '$lib/types/chat';
import { getAbilityRepository, getCharacterRepository } from '$lib/database/repository_factory';
import { SKILL_ABBREVIATIONS_TRANSLATION } from '$lib/utils/skills';

/**
 * Validate ability strings against character's abilities
 */
export const validateAbilities = async (
	ability_matches: SpecialStringMatch[],
	character_id: number,
	is_master: boolean
): Promise<ValidatedSpecialString[]> => {
	if (ability_matches.length === 0) {
		return [];
	}

	// Get character abilities
	const character = await getCharacterRepository().getPrivateCharacterById(character_id);
	if (!character) {
		return ability_matches.map((match) => ({
			...match,
			is_valid: false,
			validation_error: 'Personaggio non trovato'
		}));
	}

	// Get all abilities if master, otherwise use character's abilities
	let available_abilities: Array<{ id: number; name: string }> = [];

	if (is_master) {
		const all_abilities_grouped = await getAbilityRepository().getAbilities({});
		const all_abilities = [
			...all_abilities_grouped.race_at_birth,
			...all_abilities_grouped.race,
			...all_abilities_grouped.common,
			...all_abilities_grouped.flaws
		];
		available_abilities = all_abilities.map((a) => ({ id: a.id, name: a.name }));
	} else {
		available_abilities = [
			...character.abilities.race_at_birth,
			...character.abilities.race,
			...character.abilities.common,
			...character.abilities.flaws
		].map((a) => ({ id: a.id, name: a.name }));
	}

	const sanitized_abilities = available_abilities.map(a => sanitizeAbilitySpecialString(a));

	// Validate each ability string
	return ability_matches.map((match) => {
		// Sanitize the match content to extract skill override if present
		const sanitized_match = sanitizeAbilitySpecialString({ id: 0, name: match.content });

		const ability = sanitized_abilities.find(
			(a) => a.name.toLowerCase() === sanitized_match.name.toLowerCase()
		);

		if (ability) {
			return {
				...match,
				is_valid: true,
				ability_id: ability.id,
				// Use the skill override from the match if present, otherwise use the ability's default
				ability_skill_override: sanitized_match.skill_override || ability.skill_override,
			};
		}

		return {
			...match,
			is_valid: false,
			validation_error: is_master
				? `Abilità "${sanitized_match.name}" non esiste`
				: `Non possiedi l'abilità "${sanitized_match.name}"`
		};
	});
};

/**
 * Sanitizes the ability special string
 */
export const sanitizeAbilitySpecialString = (ability: { id: number; name: string }): SanitizedAbilitySpecialString => {
	const regex = / \((\w+)\)/i;
	const exec = regex.exec(ability.name);
	if (!exec) return ability as SanitizedAbilitySpecialString;

	const skill_abbreviation = exec[1].trim();
	const sanitized_name = ability.name.replace(exec[0], "").trim();
	return {
		id: ability.id,
		name: sanitized_name,
		skill_override: SKILL_ABBREVIATIONS_TRANSLATION[skill_abbreviation],
	}
}