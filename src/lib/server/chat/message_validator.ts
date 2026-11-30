// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import type {
	ValidationResult,
	ValidationError,
	SendMessageFormData,
	MessageType
} from '$lib/types/chat';
import { MESSAGE_TYPE } from '$lib/types/chat';
import { parseAndValidateSpecialStrings, countItemUsages } from './special_string_parser';
import {
	checkItemUsageAvailability,
	validateItemUsageCount
} from './validators/item_validator';
import { getChatConfig } from '$config/chat_server';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterPresenceRepository } from '$lib/database/repositories/character_presence_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { VALID_SKILL_KEYS } from '$lib/utils/skills';
import { ABILITY_ID_PERCEPTION } from '$config/abilities';
import { STATUS_APPROVED } from '$lib/types/character';
import { error } from '@sveltejs/kit';
import { modalsManager } from '$lib/managers/modals_manager.svelte';
import { appStateManager } from '$lib/managers/app_state_manager.svelte';

const location_repository = new LocationRepository();
const character_presence_repository = new CharacterPresenceRepository();

/**
 * Determine message type from form data and message content
 */
export const determineMessageType = (
	form_data: SendMessageFormData,
): MessageType => {
	// Check for + prefix (offgame_note override)
	if (form_data.message && form_data.message.trim().startsWith('+')) {
		return MESSAGE_TYPE.OFFGAME_NOTE;
	}

	// If no message but has dice rolls, it's dice_roll_only
	if (!form_data.message || form_data.message.trim() === '') {
		if (form_data.dice_rolls && form_data.dice_rolls.length > 0) {
			if ((form_data.whisper_recipients && form_data.whisper_recipients.length > 0) || form_data.is_master_group_whisper) {
				return MESSAGE_TYPE.DICE_ROLL_ONLY_WHISPER;
			}
			return MESSAGE_TYPE.DICE_ROLL_ONLY;
		}
	}

	// Use the specified message type
	return form_data.message_type;
};

/**
 * Validate message length
 */
const validateMessageLength = (
	message: string,
	max_length: number
): ValidationError | null => {
	if (message.length > max_length) {
		return {
			field: 'message',
			message: `Messaggio troppo lungo (massimo ${max_length} caratteri, scritti ${message.length})`,
			code: 'MESSAGE_TOO_LONG'
		};
	}
	return null;
};

/**
 * Validate message is not empty (unless dice_roll_only)
 */
const validateMessageNotEmpty = (
	message: string,
	message_type: MessageType
): ValidationError | null => {
	const is_dice_only =
		message_type === MESSAGE_TYPE.DICE_ROLL_ONLY || message_type === MESSAGE_TYPE.DICE_ROLL_ONLY_WHISPER;

	if (!is_dice_only && (!message || message.trim() === '')) {
		return {
			field: 'message',
			message: 'Il messaggio non può essere vuoto',
			code: 'MESSAGE_EMPTY'
		};
	}
	return null;
};

/**
 * Validate dice rolls data
 */
const validateDiceRolls = (form_data: SendMessageFormData): ValidationError[] => {
	const errors: ValidationError[] = [];

	if (!form_data.dice_rolls || form_data.dice_rolls.length === 0) {
		return errors;
	}

	form_data.dice_rolls.forEach((roll, index) => {
		// Validate dice sides
		const valid_sides = [2, 4, 6, 8, 10, 12, 20, 100];
		if (!valid_sides.includes(roll.dice_sides)) {
			errors.push({
				field: `dice_rolls[${index}].dice_sides`,
				message: `Facce dado non valide: ${roll.dice_sides}. Valori ammessi: ${valid_sides.join(', ')}`,
				code: 'INVALID_DICE_SIDES'
			});
		}
	});

	return errors;
};

/**
 * Validate whisper recipients
 */
const validateWhisperRecipients = (form_data: SendMessageFormData): ValidationError | null => {
	if (
		form_data.message_type === MESSAGE_TYPE.WHISPER ||
		form_data.message_type === MESSAGE_TYPE.DICE_ROLL_ONLY_WHISPER
	) {
		if (
			!form_data.is_master_group_whisper &&
			(!form_data.whisper_recipients || form_data.whisper_recipients.length === 0)
		) {
			return {
				field: 'whisper_recipients',
				message: 'Devi selezionare almeno un destinatario per i whisper',
				code: 'NO_WHISPER_RECIPIENTS'
			};
		}
	}
	return null;
};

/**
 * Validate skill names in dice rolls
 */
const validateDiceRollSkills = (form_data: SendMessageFormData): ValidationError[] => {
	const errors: ValidationError[] = [];

	if (!form_data.dice_rolls || form_data.dice_rolls.length === 0) {
		return errors;
	}

	form_data.dice_rolls.forEach((roll, index) => {
		// Caso speciale: Percezione (ability_id: -1) è permessa
		const is_percezione = roll.ability_id === ABILITY_ID_PERCEPTION;

		// Validate mutual exclusivity: can't have both ability_id and skill_name
		// Eccezione: Percezione può avere ability_skill_override
		if (roll.ability_id !== null && !is_percezione && roll.skill_name) {
			errors.push({
				field: `dice_rolls[${index}]`,
				message: `Non puoi specificare sia ability_id che skill_name`,
				code: 'CONFLICTING_ROLL_TYPE'
			});
		}

		// Validate skill_name if present (and ability_id is null)
		if (roll.ability_id === null && roll.skill_name) {
			if (!VALID_SKILL_KEYS.includes(roll.skill_name as any)) {
				errors.push({
					field: `dice_rolls[${index}].skill_name`,
					message: `Caratteristica non valida: ${roll.skill_name}. Caratteristiche valide: ${VALID_SKILL_KEYS.join(', ')}`,
					code: 'INVALID_SKILL_NAME'
				});
			}
		}
	});

	return errors;
};

/**
 * Validate complete message form data
 */
export const validateMessageFormData = async (
	form_data: SendMessageFormData,
	character_id: number,
	location_id: number,
	is_master: boolean
): Promise<ValidationResult<SendMessageFormData>> => {
	const errors: ValidationError[] = [];

	// Check that character is an active participant (persistent participation flag
	// on the presence record). A spectator has either no record or the flag unset.
	const presence = await character_presence_repository.findByCharacterAndLocation(
		character_id,
		location_id
	);
	if (!presence || !presence.is_active_participant) {
		throw error(403, 'Non puoi scrivere se sei spettatore');
	}

	// Check character approval status
	const character_repo = new CharacterRepository();
	const character = await character_repo.getPrivateCharacterById(character_id);

	if (!character) {
		throw error(403, 'Personaggio non trovato');
	}

	if (character.status !== STATUS_APPROVED) {
		throw error(403, 'Solo personaggi approvati possono inviare messaggi');
	}

	// Get location for max message length
	const location = await location_repository.findById(location_id);
	if (!location) {
		errors.push({
			field: 'location_id',
			message: 'Location non trovata',
			code: 'LOCATION_NOT_FOUND'
		});
		return { valid: false, errors };
	}

	const max_message_length = location.max_message_length || getChatConfig().default_max_message_length;

	// Determine final message type
	const message_type = determineMessageType(form_data);

	// Validate message length
	if (form_data.message) {
		const length_error = validateMessageLength(form_data.message, max_message_length);
		if (length_error) {
			errors.push(length_error);
		}
	}

	// Validate message not empty
	const empty_error = validateMessageNotEmpty(form_data.message || '', message_type);
	if (empty_error) {
		errors.push(empty_error);
	}

	// Validate dice rolls
	errors.push(...validateDiceRolls(form_data));

	// Validate dice roll skills
	errors.push(...validateDiceRollSkills(form_data));

	// Validate whisper recipients
	const whisper_error = validateWhisperRecipients(form_data);
	if (whisper_error) {
		errors.push(whisper_error);
	}

	// Parse and validate special strings if message exists
	if (form_data.message && form_data.message.trim() !== '') {
		const special_strings_result = await parseAndValidateSpecialStrings(
			form_data.message,
			character_id,
			is_master
		);

		if (!special_strings_result.all_valid) {
			errors.push(...special_strings_result.errors);
		}

		// Check item usages if player (masters don't consume items)
		if (!is_master && special_strings_result.item_strings.length > 0) {
			const item_usage_map = countItemUsages(special_strings_result.item_strings);

			// Validate item usage count
			const count_error = validateItemUsageCount(item_usage_map);
			if (count_error) {
				errors.push({
					field: 'message',
					message: count_error,
					code: 'TOO_MANY_ITEM_USES'
				});
			}

			// Check item availability
			const usage_checks = await checkItemUsageAvailability(character_id, item_usage_map);
			const failed_checks = usage_checks.filter((check) => !check.can_use);

			if (failed_checks.length > 0) {
				failed_checks.forEach((check) => {
					errors.push({
						field: 'message',
						message: `Oggetto ${check.item_name}: ${check.error}`,
						code: 'ITEM_NOT_AVAILABLE'
					});
				});
			}
		}
	}

	// If no errors, return valid
	if (errors.length === 0) {
		return {
			valid: true,
			data: {
				...form_data,
				message_type
			},
			errors: []
		};
	}

	return {
		valid: false,
		errors
	};
};
