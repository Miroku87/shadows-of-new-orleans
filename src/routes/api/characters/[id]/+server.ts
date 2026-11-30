import { json, error } from '@sveltejs/kit';
import { CharacterRepository, AbilityRepository } from '$lib/database';
import {
	validateSkillsSetPoints,
	validateRaceAbilities,
	validateCommonAbilitiesPoints,
	validateFlawsPoints,
	getCooldownInfo,
	skillSetsAreDifferent,
	calculateXpSpent,
	validateSinglePurchase
} from '$lib/utils/character';
import type { RequestHandler } from './$types';
import { ROLE_PLAYER, ROLE_MASTER, ROLE_ADMIN, STATUS_APPROVED, STATUS_DRAFT, STATUS_PENDING_APPROVAL, STATUS_DELETED, type CharacterUpdateData, type SkillsSet } from '$lib/types/character';
import type { AbilitiesByType, Ability, InputAbility } from '$lib/types/ability';
import { characterAbilitiesToArray } from '$lib/utils/abilities';
import { SUB_RACES } from '$config/character';
import { sanitizeHtml, MASTER_NOTES_ALLOWED_TAGS } from '$lib/server/html_sanitizer';
import { telegram_notifier } from '$lib/server/telegram/telegram_notifier';
import { auth } from '$lib/server/auth';

const inputAbilitiesAreDifferent = (input: InputAbility[], owned: AbilitiesByType) => {
	const owned_flat = characterAbilitiesToArray(owned);
	if (input.length !== owned_flat.length) return true;

	const sorted_input = [...input].sort((a, b) => a.ability_id - b.ability_id);
	const sorted_owned = [...owned_flat].sort((a, b) => a.id - b.id);

	for (let i = 0; i < sorted_input.length; i++) {
		if (sorted_input[i].ability_id !== sorted_owned[i].id ||
			sorted_input[i].level !== sorted_owned[i].level) {
			return true;
		}
	}

	return false;
};

/**
 * Retrieves character information
 */
export const GET: RequestHandler = async ({ params, locals }) => {
	try {
		const character_id = parseInt(params.id);
		if (isNaN(character_id)) {
			return error(400, 'ID personaggio non valido');
		}

		// Check authentication
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const character_repo = new CharacterRepository();
		const user_role = locals.user.role;
		const is_player = user_role === ROLE_PLAYER;

		// Return PublicCharacter for players, PrivateCharacter for admin/master
		if (is_player) {
			const character = await character_repo.getPublicCharacterById(character_id);

			if (!character) {
				return error(404, 'Personaggio non trovato');
			}

			return json(character);
		}

		const character = await character_repo.getPrivateCharacterById(character_id);

		if (!character) {
			return error(404, 'Personaggio non trovato');
		}

		return json(character);
	} catch (err) {
		console.error('Error retrieving character:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};

/**
 * Updates a character's data
 */
export const PUT: RequestHandler = async ({ params, request, locals }) => {
	const character_id = parseInt(params.id);
	if (isNaN(character_id)) {
		return error(400, 'ID personaggio non valido');
	}

	// Check authentication
	if (!locals.user || !locals.session) {
		return error(401, 'Non autorizzato');
	}

	const character_repo = new CharacterRepository();
	const ability_repo = new AbilityRepository();

	// Get current character
	const current_character = await character_repo.getPrivateCharacterById(character_id);
	if (!current_character) {
		return error(404, 'Personaggio non trovato');
	}

	// Check permissions
	const user_role = locals.user.role;
	const is_player = user_role === ROLE_PLAYER;
	const is_owner = locals.user.id === character_id;

	if (is_player && !is_owner) {
		return error(403, 'Puoi modificare solo il tuo personaggio');
	}

	// Parse request body
	const body = await request.json();
	const {
		skills_set,
		skill_bonuses,
		abilities,
		name,
		email,
		role,
		race,
		sub_race,
		profile_thumbnail,
		hair_color,
		eyes_color,
		height,
		real_age,
		apparent_age,
		profile_image,
		networth,
		public_background,
		private_background,
		public_master_notes,
		private_master_notes,
		experience,
		status,
		last_xp_spent_at,
	} = body;

	if (is_player) {
		// Campi sempre vietati ai player
		const master_only_fields_have_values = (
			name !== undefined
			|| email !== undefined
			|| role !== undefined
			|| networth !== undefined
			|| private_master_notes !== undefined
			|| public_master_notes !== undefined
			|| experience !== undefined
			|| last_xp_spent_at !== undefined
		);

		if (master_only_fields_have_values) {
			return error(403, 'Non puoi modificare questi campi');
		}

		// race/sub_race: modificabile solo in draft
		if (current_character.status !== STATUS_DRAFT && (race !== undefined || sub_race !== undefined)) {
			return error(403, 'Non puoi modificare la razza dopo la fase di creazione');
		}

		// private_background: modificabile solo in draft or pending_approval
		const is_pre_approval = current_character.status === STATUS_DRAFT ||
			current_character.status === STATUS_PENDING_APPROVAL;

		if (private_background !== undefined && !is_pre_approval) {
			return error(403, 'Non puoi modificare il background privato dopo l\'approvazione');
		}
	}

	// race/sub_race: solo admin può modificare (non master)
	// Only reject if the master is actually changing the value, not just sending the same one
	const is_race_changed = race !== undefined && race !== current_character.race;
	const is_sub_race_changed = sub_race !== undefined && sub_race !== current_character.sub_race;
	if (user_role === ROLE_MASTER && (is_race_changed || is_sub_race_changed)) {
		return error(403, 'Solo gli admin possono modificare razza e sottorazza dei personaggi');
	}

	// If we're in draft and we're requesting approval
	// validate character data
	if (current_character.status === STATUS_DRAFT && status === STATUS_PENDING_APPROVAL) {
		// Validate required fields
		if (!race) {
			return error(400, 'La razza è obbligatoria');
		}

		// Validate sub_race based on race requirements
		const required_sub_races = SUB_RACES[race];
		const has_sub_race = sub_race !== null && sub_race !== undefined && sub_race.trim() !== "";

		if (required_sub_races && required_sub_races.length > 0) {
			// Race requires a sub_race
			if (!has_sub_race) {
				return error(400, 'La sottorazza è obbligatoria per questa razza');
			}
			if (!required_sub_races.includes(sub_race)) {
				return error(400, 'Sottorazza non valida per questa razza');
			}
		} else {
			// Race does not require a sub_race (e.g., "umano")
			if (has_sub_race) {
				return error(400, 'Questa razza non può avere una sottorazza');
			}
		}

		if (!skills_set) {
			return error(400, 'Le caratteristiche sono obbligatorie');
		}

		if (!abilities || !Array.isArray(abilities)) {
			return error(400, 'Le abilità devono essere un array');
		}

		if (abilities.length === 0) {
			return error(400, 'Devi selezionare almeno una abilità prima di inviare il personaggio per approvazione');
		}

		// Validate skills set points
		const skills_validation = validateSkillsSetPoints(skills_set, race);
		if (!skills_validation.is_valid) {
			return error(400, skills_validation.error || 'Errore validazione caratteristiche');
		}

		// Get all abilities details to validate
		const all_ability_ids = abilities.map((a: InputAbility) => a.ability_id);
		const all_abilities_details = await ability_repo.getAbilityByIds(all_ability_ids, false) as Ability[];

		// Validate race abilities
		const race_abilities_validation = validateRaceAbilities(all_abilities_details);
		if (!race_abilities_validation.is_valid) {
			return error(400, race_abilities_validation.error || 'Errore validazione abilità di razza');
		}

		// Validate common abilities points
		const common_abilities_validation = validateCommonAbilitiesPoints(all_abilities_details, abilities);
		if (!common_abilities_validation.is_valid) {
			return error(400, common_abilities_validation.error || 'Errore validazione abilità comuni');
		}

		// Validate flaws points
		const flaws_validation = validateFlawsPoints(all_abilities_details);
		if (!flaws_validation.is_valid) {
			return error(400, flaws_validation.error || 'Errore validazione sfighe');
		}

		if (!private_background || private_background.trim().length === 0) {
			return error(400, 'Il background privato è obbligatorio per l\'approvazione');
		}
	}

	// Validate race change and clean up incompatible abilities (admin only)
	let abilities_to_sync = abilities;
	if (user_role === ROLE_ADMIN && race !== undefined && race !== current_character.race) {
		// 1. Validate sub_race compatibility
		const valid_sub_races = SUB_RACES[race] || [];
		const current_sub_race = sub_race !== undefined ? sub_race : current_character.sub_race;

		// Check if race requires a sub_race
		if (valid_sub_races.length > 0) {
			// Race requires a sub_race
			if (!current_sub_race || current_sub_race.trim() === '') {
				return error(400, 'La sottorazza è obbligatoria per questa razza');
			}
			if (!valid_sub_races.includes(current_sub_race)) {
				return error(400, 'Sottorazza non valida per questa razza');
			}
		} else {
			// Race does not require a sub_race (e.g., "umano")
			if (current_sub_race && current_sub_race.trim() !== '') {
				// Reset sub_race if incompatible
				body.sub_race = null;
			}
		}

		// 2. Get all character abilities and filter incompatible ones
		if (current_character.abilities) {
			const all_ability_ids = [
				...current_character.abilities.race_at_birth.map((a) => a.id),
				...current_character.abilities.race.map((a) => a.id),
				...current_character.abilities.common.map((a) => a.id),
				...current_character.abilities.flaws.map((a) => a.id)
			];

			if (all_ability_ids.length > 0) {
				const all_abilities = await ability_repo.getAbilityByIds(all_ability_ids, false) as Ability[];

				// Filter out incompatible abilities
				const new_sub_race = body.sub_race !== undefined ? body.sub_race : current_character.sub_race;
				const compatible_ability_ids = all_abilities
					.filter((ability) => {
						// Check race compatibility
						if (ability.races && ability.races.length > 0) {
							const has_race = ability.races.includes(race);
							if (!has_race) return false;
						}

						// Check sub_race compatibility if applicable
						if (ability.sub_races && ability.sub_races.length > 0 && new_sub_race) {
							const has_sub_race = ability.sub_races.includes(new_sub_race);
							if (!has_sub_race) return false;
						}

						return true;
					})
					.map((a) => a.id);

				// Build new abilities list preserving levels
				const compatible_abilities: InputAbility[] = [];

				for (const ability_type of ['race_at_birth', 'race', 'common', 'flaws'] as const) {
					for (const ability of current_character.abilities[ability_type]) {
						if (compatible_ability_ids.includes(ability.id)) {
							compatible_abilities.push({
								ability_id: ability.id,
								level: ability.level || 1
							});
						}
					}
				}

				// Override abilities to sync with compatible ones
				abilities_to_sync = compatible_abilities;
			}
		}
	}

	// Normalize current character's skills_set to plain numbers for comparison
	// (client sends { strength: 5, ... } but current_character has { strength: { value: 5, bonus: 0, total: 5 } })
	const current_skills_values: Record<string, number> = {};
	for (const key in current_character.skills_set) {
		const typed_key = key as keyof SkillsSet;
		current_skills_values[key] = current_character.skills_set[typed_key].value;
	}

	const skillset_changed = skills_set && skillSetsAreDifferent(skills_set, current_skills_values as unknown as SkillsSet);
	const abilities_changed = abilities_to_sync && inputAbilitiesAreDifferent(abilities_to_sync, current_character.abilities);
	const cooldown_info = getCooldownInfo(current_character);

	// Sanitize HTML fields
	const sanitized_public_master_notes = public_master_notes != null
		? sanitizeHtml(public_master_notes, MASTER_NOTES_ALLOWED_TAGS)
		: public_master_notes;
	const sanitized_private_master_notes = private_master_notes != null
		? sanitizeHtml(private_master_notes, MASTER_NOTES_ALLOWED_TAGS)
		: private_master_notes;

	const character_update_data: CharacterUpdateData = {
		name,
		email,
		role,
		race,
		sub_race,
		profile_image,
		profile_thumbnail,
		hair_color,
		eyes_color,
		height,
		real_age,
		apparent_age,
		networth,
		public_background,
		private_background,
		public_master_notes: sanitized_public_master_notes,
		private_master_notes: sanitized_private_master_notes,
		experience,
		status,
		last_xp_spent_at,
		updated_at: new Date(),
	};

	if ((skillset_changed || abilities_changed) && cooldown_info.is_active && is_player)
		return error(400, `Devi aspettare ${cooldown_info.days_remaining} giorni prima di spendere nuovamente i punti esperienza`);

	// Validate and calculate XP for player purchases
	if ((skillset_changed || abilities_changed) && is_player && current_character.status === STATUS_APPROVED) {
		const all_ability_ids = abilities_to_sync.map((a: InputAbility) => a.ability_id);
		const all_abilities_details = await ability_repo.getAbilityByIds(all_ability_ids) as AbilitiesByType;

		// Validate single purchase limitation
		const single_purchase_validation = validateSinglePurchase(
			current_character.abilities,
			all_abilities_details,
			current_character.skills_set,
			skills_set ? skills_set : current_character.skills_set
		);

		if (!single_purchase_validation.is_valid) {
			return error(400, single_purchase_validation.error || 'Puoi fare solo un acquisto per volta');
		}

		// Calculate XP spent and update
		const experience_cost = calculateXpSpent(
			current_character.abilities,
			all_abilities_details,
			current_character.skills_set,
			skills_set ? skills_set : current_character.skills_set
		);

		character_update_data.experience = current_character.experience - experience_cost;
		character_update_data.last_xp_spent_at = new Date();
	}

	const is_requesting_approval = current_character.status === STATUS_DRAFT && status === STATUS_PENDING_APPROVAL;

	try {
		// Update character in transaction
		await character_repo.updateCharacter(character_id, character_update_data);

		// Update stats
		if (skills_set !== undefined) await character_repo.updateCharacterStats(character_id, skills_set);

		// Update skill bonuses
		if (skill_bonuses !== undefined) await character_repo.updateCharacterSkillBonuses(character_id, skill_bonuses);

		// Sync abilities
		if (abilities_to_sync !== undefined) await character_repo.syncCharacterAbilities(character_id, abilities_to_sync);

		const updated_character = await character_repo.getPrivateCharacterById(character_id);
		if (!updated_character) {
			return error(500, 'Errore durante il recupero del personaggio aggiornato');
		}

		if (is_requesting_approval) {
			telegram_notifier.initialize();
			telegram_notifier.notifyCharacterPendingApproval(
				character_id,
				updated_character.name
			).catch((err) => {
				console.error('[TelegramNotifier] Failed to send approval notification:', err);
			});
		}

		return json(updated_character);
	} catch (err) {
		console.error('Error updating character:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};

/**
 * DELETE handler - soft delete a character (admin only)
 */
export const DELETE: RequestHandler = async ({ params, locals }) => {
	const character_id = parseInt(params.id);
	if (isNaN(character_id)) {
		return error(400, 'ID personaggio non valido');
	}

	if (!locals.user || !locals.session) {
		return error(401, 'Non autorizzato');
	}

	if (locals.user.role !== ROLE_ADMIN) {
		return error(403, 'Solo gli admin possono eliminare personaggi');
	}

	if (locals.user.id === character_id) {
		return error(400, 'Non puoi eliminare il tuo stesso personaggio');
	}

	const character_repo = new CharacterRepository();
	const character = await character_repo.getPrivateCharacterById(character_id);
	if (!character) {
		return error(404, 'Personaggio non trovato');
	}

	try {
		await character_repo.updateCharacter(character_id, {
			status: STATUS_DELETED
		} as CharacterUpdateData);

		// Invalidate all sessions for the deleted character
		await auth.invalidateUserSessions(character_id);

		return json({ success: true });
	} catch (err) {
		console.error('Error deleting character:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
