// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { AbilityRepository } from '$lib/database/repositories/ability_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { ChatMessageRepository } from '$lib/database/repositories/chat_message_repository';
import { CharacterPresenceRepository } from '$lib/database/repositories/character_presence_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { LocationMasterNoteRepository } from '$lib/database/repositories/location_master_note_repository';
import { DiceRollRepository } from '$lib/database/repositories/dice_roll_repository';
import { BoardSectionRepository } from '$lib/database/repositories/board_section_repository';
import { BoardThreadRepository } from '$lib/database/repositories/board_thread_repository';
import { BoardMessageRepository } from '$lib/database/repositories/board_message_repository';
import { BoardPreferenceRepository } from '$lib/database/repositories/board_preference_repository';
import { BoardReadStatusRepository } from '$lib/database/repositories/board_read_status_repository';
import { WeatherRepository } from '$lib/database/repositories/weather_repository';
import { LoginLockRepository } from '$lib/database/repositories/login_lock_repository';
import { WildMagicRepository } from '$lib/database/repositories/wild_magic_repository';

/**
 * Lazy initialization singleton for repositories
 * This prevents database connection issues during module import
 */

let ability_repository: AbilityRepository | null = null;
let character_repository: CharacterRepository | null = null;
let chat_message_repository: ChatMessageRepository | null = null;
let character_presence_repository: CharacterPresenceRepository | null = null;
let location_repository: LocationRepository | null = null;
let location_master_note_repository: LocationMasterNoteRepository | null = null;
let dice_roll_repository: DiceRollRepository | null = null;
let board_section_repository: BoardSectionRepository | null = null;
let board_thread_repository: BoardThreadRepository | null = null;
let board_message_repository: BoardMessageRepository | null = null;
let board_preference_repository: BoardPreferenceRepository | null = null;
let board_read_status_repository: BoardReadStatusRepository | null = null;
let weather_repository: WeatherRepository | null = null;
let login_lock_repository: LoginLockRepository | null = null;
let wild_magic_repository: WildMagicRepository | null = null;

/**
 * Get AbilityRepository instance (lazy initialized)
 */
export const getAbilityRepository = (): AbilityRepository => {
	if (!ability_repository) {
		ability_repository = new AbilityRepository();
	}
	return ability_repository;
};

/**
 * Get CharacterRepository instance (lazy initialized)
 */
export const getCharacterRepository = (): CharacterRepository => {
	if (!character_repository) {
		character_repository = new CharacterRepository();
	}
	return character_repository;
};

/**
 * Get ChatMessageRepository instance (lazy initialized)
 */
export const getChatMessageRepository = (): ChatMessageRepository => {
	if (!chat_message_repository) {
		chat_message_repository = new ChatMessageRepository();
	}
	return chat_message_repository;
};

/**
 * Get CharacterPresenceRepository instance (lazy initialized)
 */
export const getCharacterPresenceRepository = (): CharacterPresenceRepository => {
	if (!character_presence_repository) {
		character_presence_repository = new CharacterPresenceRepository();
	}
	return character_presence_repository;
};

/**
 * Get LocationRepository instance (lazy initialized)
 */
export const getLocationRepository = (): LocationRepository => {
	if (!location_repository) {
		location_repository = new LocationRepository();
	}
	return location_repository;
};

/**
 * Get LocationMasterNoteRepository instance (lazy initialized)
 */
export const getLocationMasterNoteRepository = (): LocationMasterNoteRepository => {
	if (!location_master_note_repository) {
		location_master_note_repository = new LocationMasterNoteRepository();
	}
	return location_master_note_repository;
};

/**
 * Get DiceRollRepository instance (lazy initialized)
 */
export const getDiceRollRepository = (): DiceRollRepository => {
	if (!dice_roll_repository) {
		dice_roll_repository = new DiceRollRepository();
	}
	return dice_roll_repository;
};

/**
 * Get BoardSectionRepository instance (lazy initialized)
 */
export const getBoardSectionRepository = (): BoardSectionRepository => {
	if (!board_section_repository) {
		board_section_repository = new BoardSectionRepository();
	}
	return board_section_repository;
};

/**
 * Get BoardThreadRepository instance (lazy initialized)
 */
export const getBoardThreadRepository = (): BoardThreadRepository => {
	if (!board_thread_repository) {
		board_thread_repository = new BoardThreadRepository();
	}
	return board_thread_repository;
};

/**
 * Get BoardMessageRepository instance (lazy initialized)
 */
export const getBoardMessageRepository = (): BoardMessageRepository => {
	if (!board_message_repository) {
		board_message_repository = new BoardMessageRepository();
	}
	return board_message_repository;
};

/**
 * Get BoardPreferenceRepository instance (lazy initialized)
 */
export const getBoardPreferenceRepository = (): BoardPreferenceRepository => {
	if (!board_preference_repository) {
		board_preference_repository = new BoardPreferenceRepository();
	}
	return board_preference_repository;
};

/**
 * Get BoardReadStatusRepository instance (lazy initialized)
 */
export const getBoardReadStatusRepository = (): BoardReadStatusRepository => {
	if (!board_read_status_repository) {
		board_read_status_repository = new BoardReadStatusRepository();
	}
	return board_read_status_repository;
};

/**
 * Get WeatherRepository instance (lazy initialized)
 */
export const getWeatherRepository = (): WeatherRepository => {
	if (!weather_repository) {
		weather_repository = new WeatherRepository();
	}
	return weather_repository;
};

/**
 * Get LoginLockRepository instance (lazy initialized)
 */
export const getLoginLockRepository = (): LoginLockRepository => {
	if (!login_lock_repository) {
		login_lock_repository = new LoginLockRepository();
	}
	return login_lock_repository;
};

/**
 * Get WildMagicRepository instance (lazy initialized)
 */
export const getWildMagicRepository = (): WildMagicRepository => {
	if (!wild_magic_repository) {
		wild_magic_repository = new WildMagicRepository();
	}
	return wild_magic_repository;
};
