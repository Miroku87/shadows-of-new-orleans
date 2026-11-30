// Ability input validators -- pure validation functions for API payloads.
// These functions check structural validity (types, required fields, lengths)
// but NOT authorization (which is handled by permissions.ts).

import { VALID_SKILL_KEYS } from '$lib/utils/skills';

/** Validation result -- either success or an error message */
export interface ValidationResult {
	valid: boolean;
	error: string | null;
}

const VALID: ValidationResult = { valid: true, error: null };

/** Create a failed validation result */
const invalid = (error: string): ValidationResult => ({ valid: false, error });

const NAME_MAX_LENGTH = 255;
const VALID_TYPES = ['race_at_birth', 'race', 'common', 'flaw'] as const;
const VALID_USE_TYPES = ['active', 'passive'] as const;
const VALID_DURATION_TYPES = ['combat', 'real_time'] as const;
const VALID_RACES = ['umano', 'vampiro', 'shifter', 'gifted'] as const;
const VALID_SUB_RACES = ['incubo', 'succube', 'ancestrale', 'ascetico', 'iena', 'lupo', 'pantera', 'naga'] as const;

/**
 * Validate a string field is non-empty and within length bounds
 */
const validateString = (value: unknown, field_name: string, max_length: number): ValidationResult => {
	if (typeof value !== 'string' || value.trim().length === 0) {
		return invalid(`${field_name} deve essere una stringa non vuota`);
	}
	if (value.trim().length > max_length) {
		return invalid(`${field_name} deve avere al massimo ${max_length} caratteri`);
	}
	return VALID;
};

/**
 * Validate that a value is a non-negative integer
 */
const validateNonNegativeInt = (value: unknown, field_name: string): ValidationResult => {
	if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
		return invalid(`${field_name} deve essere un intero >= 0`);
	}
	return VALID;
};

/**
 * Validate that a value is one of the allowed enum values
 */
const validateEnum = (value: unknown, field_name: string, allowed: readonly string[]): ValidationResult => {
	if (typeof value !== 'string' || !allowed.includes(value)) {
		return invalid(`${field_name} deve essere uno di: ${allowed.join(', ')}`);
	}
	return VALID;
};

/**
 * Validate an array of strings where each element must be in an allowed set
 */
const validateStringArray = (value: unknown, field_name: string, allowed: readonly string[]): ValidationResult => {
	if (!Array.isArray(value)) {
		return invalid(`${field_name} deve essere un array`);
	}
	for (const item of value) {
		if (typeof item !== 'string' || !allowed.includes(item)) {
			return invalid(`${field_name} contiene un valore non valido: ${item}`);
		}
	}
	return VALID;
};

/**
 * Validate the requirements object (skills and abilities prerequisites)
 */
const validateRequirements = (requirements: unknown): ValidationResult => {
	if (requirements === undefined || requirements === null) {
		return VALID;
	}

	if (typeof requirements !== 'object') {
		return invalid('requirements deve essere un oggetto');
	}

	const req = requirements as Record<string, unknown>;

	// Validate skills requirements
	if (req.skills !== undefined) {
		if (!Array.isArray(req.skills)) {
			return invalid('requirements.skills deve essere un array');
		}
		for (const skill_req of req.skills) {
			if (typeof skill_req !== 'object' || skill_req === null) {
				return invalid('Ogni requisito skill deve essere un oggetto');
			}
			const sr = skill_req as Record<string, unknown>;

			if (typeof sr.skill !== 'string' || !VALID_SKILL_KEYS.includes(sr.skill as typeof VALID_SKILL_KEYS[number])) {
				return invalid(`Skill non valida nei requisiti: ${sr.skill}`);
			}
			if (typeof sr.min_value !== 'number' || !Number.isInteger(sr.min_value) || sr.min_value <= 0) {
				return invalid('min_value deve essere un intero positivo');
			}
		}
	}

	// Validate abilities requirements
	if (req.abilities !== undefined) {
		if (!Array.isArray(req.abilities)) {
			return invalid('requirements.abilities deve essere un array');
		}
		for (const ability_req of req.abilities) {
			if (typeof ability_req !== 'string' || ability_req.trim().length === 0) {
				return invalid('Ogni requisito abilita deve essere una stringa non vuota');
			}
		}
	}

	return VALID;
};

/**
 * Validate a CreateAbilityPayload
 */
export const validateCreateAbilityPayload = (payload: unknown): ValidationResult => {
	if (!payload || typeof payload !== 'object') {
		return invalid('Payload obbligatorio');
	}

	const data = payload as Record<string, unknown>;

	// Required: name
	const name_result = validateString(data.name, 'name', NAME_MAX_LENGTH);
	if (!name_result.valid) return name_result;

	// Required: type
	const type_result = validateEnum(data.type, 'type', VALID_TYPES);
	if (!type_result.valid) return type_result;

	// Required: use_type
	const use_type_result = validateEnum(data.use_type, 'use_type', VALID_USE_TYPES);
	if (!use_type_result.valid) return use_type_result;

	// Required: description
	const desc_result = validateString(data.description, 'description', 10000);
	if (!desc_result.valid) return desc_result;

	// Required: cost
	const cost_result = validateNonNegativeInt(data.cost, 'cost');
	if (!cost_result.valid) return cost_result;

	// Required: is_upgradable
	if (typeof data.is_upgradable !== 'boolean') {
		return invalid('is_upgradable deve essere un booleano');
	}

	// Optional: duration_turns
	if (data.duration_turns !== undefined && data.duration_turns !== null) {
		const dt_result = validateNonNegativeInt(data.duration_turns, 'duration_turns');
		if (!dt_result.valid) return dt_result;
	}

	// Optional: duration_hours
	if (data.duration_hours !== undefined && data.duration_hours !== null) {
		const dh_result = validateNonNegativeInt(data.duration_hours, 'duration_hours');
		if (!dh_result.valid) return dh_result;
	}

	// Optional: duration_type
	if (data.duration_type !== undefined && data.duration_type !== null) {
		const dtype_result = validateEnum(data.duration_type, 'duration_type', VALID_DURATION_TYPES);
		if (!dtype_result.valid) return dtype_result;
	}

	// Required: races (can be empty array)
	const races_result = validateStringArray(data.races, 'races', VALID_RACES);
	if (!races_result.valid) return races_result;

	// Required: sub_races (can be empty array)
	const sub_races_result = validateStringArray(data.sub_races, 'sub_races', VALID_SUB_RACES);
	if (!sub_races_result.valid) return sub_races_result;

	// Required: skills_modified (can be empty array)
	const skills_result = validateStringArray(data.skills_modified, 'skills_modified', VALID_SKILL_KEYS);
	if (!skills_result.valid) return skills_result;

	// Optional: requirements
	const req_result = validateRequirements(data.requirements);
	if (!req_result.valid) return req_result;

	return VALID;
};

/**
 * Validate an UpdateAbilityPayload (all fields optional, at least one required)
 */
export const validateUpdateAbilityPayload = (payload: unknown): ValidationResult => {
	if (!payload || typeof payload !== 'object') {
		return invalid('Payload obbligatorio');
	}

	const data = payload as Record<string, unknown>;
	const updatable_fields = [
		'name', 'type', 'use_type', 'description', 'cost', 'is_upgradable',
		'duration_turns', 'duration_hours', 'duration_type',
		'races', 'sub_races', 'skills_modified', 'requirements', 'is_active'
	];

	const has_any_field = updatable_fields.some(field => data[field] !== undefined);
	if (!has_any_field) {
		return invalid('Almeno un campo deve essere presente');
	}

	// Validate each field if present
	if (data.name !== undefined) {
		const r = validateString(data.name, 'name', NAME_MAX_LENGTH);
		if (!r.valid) return r;
	}

	if (data.type !== undefined) {
		const r = validateEnum(data.type, 'type', VALID_TYPES);
		if (!r.valid) return r;
	}

	if (data.use_type !== undefined) {
		const r = validateEnum(data.use_type, 'use_type', VALID_USE_TYPES);
		if (!r.valid) return r;
	}

	if (data.description !== undefined) {
		const r = validateString(data.description, 'description', 10000);
		if (!r.valid) return r;
	}

	if (data.cost !== undefined) {
		const r = validateNonNegativeInt(data.cost, 'cost');
		if (!r.valid) return r;
	}

	if (data.is_upgradable !== undefined && typeof data.is_upgradable !== 'boolean') {
		return invalid('is_upgradable deve essere un booleano');
	}

	if (data.is_active !== undefined && typeof data.is_active !== 'boolean') {
		return invalid('is_active deve essere un booleano');
	}

	if (data.duration_turns !== undefined && data.duration_turns !== null) {
		const r = validateNonNegativeInt(data.duration_turns, 'duration_turns');
		if (!r.valid) return r;
	}

	if (data.duration_hours !== undefined && data.duration_hours !== null) {
		const r = validateNonNegativeInt(data.duration_hours, 'duration_hours');
		if (!r.valid) return r;
	}

	if (data.duration_type !== undefined && data.duration_type !== null) {
		const r = validateEnum(data.duration_type, 'duration_type', VALID_DURATION_TYPES);
		if (!r.valid) return r;
	}

	if (data.races !== undefined) {
		const r = validateStringArray(data.races, 'races', VALID_RACES);
		if (!r.valid) return r;
	}

	if (data.sub_races !== undefined) {
		const r = validateStringArray(data.sub_races, 'sub_races', VALID_SUB_RACES);
		if (!r.valid) return r;
	}

	if (data.skills_modified !== undefined) {
		const r = validateStringArray(data.skills_modified, 'skills_modified', VALID_SKILL_KEYS);
		if (!r.valid) return r;
	}

	if (data.requirements !== undefined) {
		const r = validateRequirements(data.requirements);
		if (!r.valid) return r;
	}

	return VALID;
};
