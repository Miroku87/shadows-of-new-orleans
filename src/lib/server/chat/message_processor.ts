// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import type {
	SendMessageFormData,
	CreateChatMessageData,
	CreateWhisperRecipientData,
	DiceRollFormData,
	MessageType
} from '$lib/types/chat';
import { parseAndValidateSpecialStrings } from './special_string_parser';
import { calculateAbilityDiceRoll, calculatePureDiceRoll, calculateCharacteristicDiceRoll } from './dice_roll_calculator';
import { cleanMessageText } from './message_utils';
import { ABILITY_ID_PERCEPTION, ABILITY_ID_WILD_MAGIC } from '$config/abilities';

/**
 * Process a message with special strings and prepare data for database creation
 * This function contains all the business logic for message processing that was previously in the endpoint
 */
export const processMessageForCreation = async (
	character_id: number,
	location_id: number,
	validated_data: SendMessageFormData,
	is_master: boolean
): Promise<CreateChatMessageData> => {
	// Clean message text (remove + prefix if offgame_note)
	const cleaned_message = validated_data.message
		? cleanMessageText(validated_data.message, validated_data.message_type)
		: '';

	// Parse special strings for abilities and items
	const special_strings_result = cleaned_message
		? await parseAndValidateSpecialStrings(cleaned_message, character_id, is_master)
		: { ability_strings: [], item_strings: [], all_valid: true, errors: [] };

	// Auto-add dice rolls for abilities in message
	const dice_rolls_to_create = validated_data.dice_rolls ? [...validated_data.dice_rolls] : [];

	for (const ability_str of special_strings_result.ability_strings) {
		// Check if this ability with the same skill override already has a dice roll
		// Two rolls with same ability_id but different skill_override should be treated as separate
		const already_has_roll = dice_rolls_to_create.some(
			(roll) =>
				roll.ability_id === ability_str.ability_id &&
				roll.ability_skill_override === ability_str.ability_skill_override
		);

		if (!already_has_roll && ability_str.ability_id) {
			// Add automatic dice roll for this ability
			dice_rolls_to_create.push({
				dice_sides: 10, // Default to d10
				ability_id: ability_str.ability_id,
				ability_skill_override: ability_str.ability_skill_override,
				extra_modifier: 0,
				visible_for_players: true
			});
		}
	}

	// Override visibility: if whispering to any player, all dice must be visible
	const has_player_recipients =
		validated_data.whisper_recipients &&
		validated_data.whisper_recipients.some((id) => id !== 0);

	if (has_player_recipients) {
		dice_rolls_to_create.forEach((roll) => {
			roll.visible_for_players = true;
		});
	}

	// Calculate dice rolls
	const calculated_dice_rolls = await Promise.all(
		dice_rolls_to_create.map(async (roll) => {
			let result;
			let saved_ability_id = roll.ability_id;

			// Caso speciale: Percezione (pseudo-abilità)
			// Converte in tiro caratteristica su intelligence
			// Wild magic: pure d100 roll with no modifiers
			if (roll.ability_id === ABILITY_ID_WILD_MAGIC) {
				result = calculatePureDiceRoll(100, 0);
				result.ability_skill_name = 'magia selvaggia';
				saved_ability_id = null;
				roll.visible_for_players = false;
			} else if (roll.ability_id === ABILITY_ID_PERCEPTION) {
				result = await calculateCharacteristicDiceRoll(
					character_id,
					'intelligence',
					roll.dice_sides,
					roll.extra_modifier
				);

				// Sovrascrive il nome della skill per il display
				// Questo farà apparire "Percezione" nel badge invece di "INT"
				result.ability_skill_name = 'percezione';
				// Percezione non deve essere salvata con ability_id = -1
				saved_ability_id = null;
			} else if (roll.ability_id) {
				// Case 1: Ability roll (ability_id set)
				result = await calculateAbilityDiceRoll(
					character_id,
					roll.ability_id,
					roll.dice_sides,
					roll.extra_modifier,
					roll.ability_skill_override
				);
			} else if (roll.skill_name) {
				// Case 2: Characteristic roll (ability_id null, skill_name set)
				result = await calculateCharacteristicDiceRoll(
					character_id,
					roll.skill_name,
					roll.dice_sides,
					roll.extra_modifier
				);
			} else {
				// Case 3: Pure roll (ability_id null, skill_name null)
				result = calculatePureDiceRoll(roll.dice_sides, roll.extra_modifier);
			}

			return {
				ability_id: saved_ability_id,
				dice_sides: result.dice_sides,
				dice_roll_result: result.dice_roll_result,
				ability_skill_modifier: result.ability_skill_modifier,
				ability_skill_name: result.ability_skill_name,
				ability_level_modifier: result.ability_level_modifier,
				extra_modifier: result.extra_modifier,
				total: result.total,
				visible_for_players: roll.visible_for_players ?? true
			};
		})
	);

	// Prepare item usages
	const item_usages = special_strings_result.item_strings.map((item_str) => ({
		character_item_id: item_str.item_id || null,
		item_name: item_str.content,
		quantity_used: 1
	}));

	// Prepare whisper recipients
	const whisper_recipients: CreateWhisperRecipientData[] = validated_data.whisper_recipients
		? validated_data.whisper_recipients
				.filter((id) => id !== 0) // Remove Master (id=0) from normal recipients
				.map((recipient_id) => ({
					recipient_character_id: recipient_id,
					is_master_group: false
				}))
		: [];

	// Add master group recipient if specified
	if (validated_data.is_master_group_whisper) {
		whisper_recipients.push({
			recipient_character_id: null, // null for master group (no specific character)
			is_master_group: true
		});
	}

	// Create message data
	return {
		location_id,
		character_id,
		message_type: validated_data.message_type,
		message: cleaned_message,
		character_tag: validated_data.character_tag || undefined,
		message_tag: validated_data.message_tag || undefined,
		dice_rolls: calculated_dice_rolls.length > 0 ? calculated_dice_rolls : undefined,
		item_usages: item_usages.length > 0 ? item_usages : undefined,
		whisper_recipients: whisper_recipients.length > 0 ? whisper_recipients : undefined
	};
};
