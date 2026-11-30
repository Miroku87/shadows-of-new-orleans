// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import type { SpecialStringMatch, ValidatedSpecialString } from '$lib/types/chat';
import { getCharacterRepository } from '$lib/database/repository_factory';

/**
 * Validate mention strings against existing characters
 */
export const validateMentions = async (
	mention_matches: SpecialStringMatch[]
): Promise<ValidatedSpecialString[]> => {
	if (mention_matches.length === 0) {
		return [];
	}

	// Validate each mention string by searching for the character
	const validated = await Promise.all(
		mention_matches.map(async (match) => {
			const character = await getCharacterRepository().getCharacterByName(match.content);

			if (character) {
				return {
					...match,
					is_valid: true,
					character_id: character.id
				};
			}

			return {
				...match,
				is_valid: false,
				validation_error: `Personaggio "${match.content}" non trovato`
			};
		})
	);

	return validated;
};
