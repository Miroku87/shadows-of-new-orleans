// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import type {
	SpecialStringMatch,
	ValidatedSpecialString,
	ParseSpecialStringsResult,
	ValidationError
} from '$lib/types/chat';
import { getChatConfig } from '$config/chat_server';
import { MESSAGE_DELIMITERS } from '$config/message_delimiters';
import { validateAbilities } from './validators/ability_validator';
import { validateItems } from './validators/item_validator';
import { validateMentions } from './validators/mention_validator';

/**
 * Escape special regex characters in a string
 */
const escapeRegex = (str: string): string => {
	return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

/**
 * Build a regex pattern for matching content between delimiters
 */
const buildPattern = (startDelimiter: string, endDelimiter: string): RegExp => {
	const escapedStart = escapeRegex(startDelimiter);
	const escapedEnd = escapeRegex(endDelimiter);
	const negatedEnd = escapeRegex(endDelimiter);
	return new RegExp(`${escapedStart}([^${negatedEnd}]+)${escapedEnd}`, 'g');
};

/**
 * Regular expressions for special string patterns
 * Built dynamically from MESSAGE_DELIMITERS to ensure consistency
 */
const PATTERNS = {
	dialogue: buildPattern(MESSAGE_DELIMITERS.DIALOGUE_START, MESSAGE_DELIMITERS.DIALOGUE_END),
	ability: buildPattern(MESSAGE_DELIMITERS.ABILITY_START, MESSAGE_DELIMITERS.ABILITY_END),
	item: buildPattern(MESSAGE_DELIMITERS.ITEM_START, MESSAGE_DELIMITERS.ITEM_END),
	mention: buildPattern(MESSAGE_DELIMITERS.MENTION_START, MESSAGE_DELIMITERS.MENTION_END),
	free_tag: buildPattern(MESSAGE_DELIMITERS.FREE_TAG_START, MESSAGE_DELIMITERS.FREE_TAG_END)
} as const;

/**
 * Extract all matches of a specific pattern from text
 */
const extractMatches = (
	text: string,
	pattern: RegExp,
	type: ValidatedSpecialString['type']
): SpecialStringMatch[] => {
	const matches: SpecialStringMatch[] = [];
	let match: RegExpExecArray | null;

	// Reset regex state
	pattern.lastIndex = 0;

	while ((match = pattern.exec(text)) !== null) {
		matches.push({
			type,
			raw: match[0],
			content: match[1].trim(),
			start_index: match.index,
			end_index: match.index + match[0].length
		});
	}

	return matches;
};

/**
 * Parse all special strings from message text
 */
export const parseSpecialStrings = (message: string): SpecialStringMatch[] => {
	const all_matches: SpecialStringMatch[] = [];

	// Extract all types of special strings
	all_matches.push(...extractMatches(message, PATTERNS.dialogue, 'dialogue'));
	all_matches.push(...extractMatches(message, PATTERNS.ability, 'ability'));
	all_matches.push(...extractMatches(message, PATTERNS.item, 'item'));
	all_matches.push(...extractMatches(message, PATTERNS.mention, 'mention'));
	all_matches.push(...extractMatches(message, PATTERNS.free_tag, 'free_tag'));

	// Sort by start_index to maintain order in text
	return all_matches.sort((a, b) => a.start_index - b.start_index);
};

/**
 * Parse and validate all special strings in a message
 */
export const parseAndValidateSpecialStrings = async (
	message: string,
	character_id: number,
	is_master: boolean
): Promise<ParseSpecialStringsResult> => {
	const config = getChatConfig();
	const errors: ValidationError[] = [];

	// Parse all special strings
	const all_matches = parseSpecialStrings(message);

	// Check total count limit
	if (all_matches.length > config.max_special_strings) {
		errors.push({
			field: 'message',
			message: `Troppi elementi speciali nel messaggio (massimo ${config.max_special_strings}, trovati ${all_matches.length})`,
			code: 'TOO_MANY_SPECIAL_STRINGS'
		});
	}

	// Separate by type
	const dialogue_matches = all_matches.filter((m) => m.type === 'dialogue');
	const ability_matches = all_matches.filter((m) => m.type === 'ability');
	const item_matches = all_matches.filter((m) => m.type === 'item');
	const mention_matches = all_matches.filter((m) => m.type === 'mention');
	const free_tag_matches = all_matches.filter((m) => m.type === 'free_tag');

	// Validate each type using specialized validators
	const validated_dialogues: ValidatedSpecialString[] = dialogue_matches.map((m) => ({
		...m,
		is_valid: true
	}));

	const validated_abilities = await validateAbilities(
		ability_matches,
		character_id,
		is_master
	);

	const validated_items = await validateItems(item_matches, character_id, is_master);

	const validated_mentions = await validateMentions(mention_matches);

	const validated_free_tags: ValidatedSpecialString[] = free_tag_matches.map((m) => ({
		...m,
		is_valid: true
	}));

	// Check for validation errors
	const all_validated = [
		...validated_dialogues,
		...validated_abilities,
		...validated_items,
		...validated_mentions,
		...validated_free_tags
	];

	const invalid_strings = all_validated.filter((s) => !s.is_valid);
	if (invalid_strings.length > 0) {
		invalid_strings.forEach((s) => {
			errors.push({
				field: 'message',
				message: s.validation_error || 'Stringa speciale non valida',
				code: 'INVALID_SPECIAL_STRING'
			});
		});
	}

	return {
		dialogue_strings: validated_dialogues,
		ability_strings: validated_abilities,
		item_strings: validated_items,
		mention_strings: validated_mentions,
		free_tag_strings: validated_free_tags,
		all_valid: errors.length === 0,
		total_count: all_matches.length,
		errors
	};
};

/**
 * Count usage of each item in the message
 */
export const countItemUsages = (validated_items: ValidatedSpecialString[]): Map<number, number> => {
	const usage_map = new Map<number, number>();

	validated_items.forEach((item) => {
		if (item.is_valid && item.item_id) {
			const current = usage_map.get(item.item_id) || 0;
			usage_map.set(item.item_id, current + 1);
		}
	});

	return usage_map;
};

/**
 * Get unique ability IDs from validated ability strings (for auto-adding dice rolls)
 */
export const getUniqueAbilityIds = (validated_abilities: ValidatedSpecialString[]): number[] => {
	const ability_ids = new Set<number>();

	validated_abilities.forEach((ability) => {
		if (ability.is_valid && ability.ability_id) {
			ability_ids.add(ability.ability_id);
		}
	});

	return Array.from(ability_ids);
};
