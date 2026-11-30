import { describe, it, expect } from 'vitest';
import { validateCreateAbilityPayload, validateUpdateAbilityPayload } from '$lib/server/abilities/validators';

/** Builds a minimal valid create payload for testing */
const buildValidCreatePayload = (overrides: Record<string, unknown> = {}) => ({
	name: 'Test Ability',
	type: 'common',
	use_type: 'active',
	description: 'A test ability description',
	cost: 50,
	is_upgradable: true,
	races: ['vampiro'],
	sub_races: ['incubo'],
	skills_modified: ['strength'],
	...overrides
});

describe('validateCreateAbilityPayload', () => {
	describe('valid payloads', () => {
		it('should accept a minimal valid payload', () => {
			const payload = buildValidCreatePayload();
			const result = validateCreateAbilityPayload(payload);
			expect(result.valid).toBe(true);
			expect(result.error).toBeNull();
		});

		it('should accept a payload with empty arrays', () => {
			const payload = buildValidCreatePayload({
				races: [],
				sub_races: [],
				skills_modified: []
			});
			const result = validateCreateAbilityPayload(payload);
			expect(result.valid).toBe(true);
		});

		it('should accept a payload with all valid types', () => {
			const types = ['race_at_birth', 'race', 'common', 'flaw'] as const;
			for (const type of types) {
				const result = validateCreateAbilityPayload(buildValidCreatePayload({ type }));
				expect(result.valid).toBe(true);
			}
		});

		it('should accept a payload with all valid use_types', () => {
			const use_types = ['active', 'passive'] as const;
			for (const use_type of use_types) {
				const result = validateCreateAbilityPayload(buildValidCreatePayload({ use_type }));
				expect(result.valid).toBe(true);
			}
		});

		it('should accept a payload with all valid races', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				races: ['umano', 'vampiro', 'shifter', 'gifted']
			}));
			expect(result.valid).toBe(true);
		});

		it('should accept a payload with all valid sub_races', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				sub_races: ['incubo', 'succube', 'ancestrale', 'ascetico', 'iena', 'lupo', 'pantera', 'naga']
			}));
			expect(result.valid).toBe(true);
		});

		it('should accept a payload with all valid skills_modified', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				skills_modified: ['strength', 'dexterity', 'constitution', 'intelligence', 'temperament', 'charisma', 'spark']
			}));
			expect(result.valid).toBe(true);
		});

		it('should accept optional duration fields', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				duration_turns: 3,
				duration_hours: 1,
				duration_type: 'combat'
			}));
			expect(result.valid).toBe(true);
		});

		it('should accept duration_type real_time', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				duration_type: 'real_time'
			}));
			expect(result.valid).toBe(true);
		});

		it('should accept a payload with skill requirements', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				requirements: {
					skills: [
						{ skill: 'strength', min_value: 3 },
						{ skill: 'dexterity', min_value: 2 }
					]
				}
			}));
			expect(result.valid).toBe(true);
		});

		it('should accept a payload with ability requirements', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				requirements: {
					abilities: ['4 vampiro abilities']
				}
			}));
			expect(result.valid).toBe(true);
		});

		it('should accept a payload with both skill and ability requirements', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				requirements: {
					skills: [{ skill: 'intelligence', min_value: 4 }],
					abilities: ['3 shifter abilities']
				}
			}));
			expect(result.valid).toBe(true);
		});

		it('should accept null requirements', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				requirements: null
			}));
			expect(result.valid).toBe(true);
		});

		it('should accept cost of 0', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ cost: 0 }));
			expect(result.valid).toBe(true);
		});

		it('should accept is_upgradable false', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ is_upgradable: false }));
			expect(result.valid).toBe(true);
		});
	});

	describe('invalid payloads - missing/null/wrong type', () => {
		it('should reject null payload', () => {
			const result = validateCreateAbilityPayload(null);
			expect(result.valid).toBe(false);
			expect(result.error).not.toBeNull();
		});

		it('should reject undefined payload', () => {
			const result = validateCreateAbilityPayload(undefined);
			expect(result.valid).toBe(false);
		});

		it('should reject non-object payload', () => {
			const result = validateCreateAbilityPayload('string');
			expect(result.valid).toBe(false);
		});
	});

	describe('invalid payloads - name field', () => {
		it('should reject missing name', () => {
			const { name, ...payload } = buildValidCreatePayload();
			const result = validateCreateAbilityPayload(payload);
			expect(result.valid).toBe(false);
		});

		it('should reject empty name', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ name: '' }));
			expect(result.valid).toBe(false);
		});

		it('should reject whitespace-only name', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ name: '   ' }));
			expect(result.valid).toBe(false);
		});

		it('should reject name exceeding max length', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				name: 'a'.repeat(256)
			}));
			expect(result.valid).toBe(false);
		});

		it('should reject non-string name', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ name: 123 }));
			expect(result.valid).toBe(false);
		});
	});

	describe('invalid payloads - type field', () => {
		it('should reject invalid type', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ type: 'invalid' }));
			expect(result.valid).toBe(false);
		});

		it('should reject missing type', () => {
			const { type, ...payload } = buildValidCreatePayload();
			const result = validateCreateAbilityPayload(payload);
			expect(result.valid).toBe(false);
		});

		it('should reject numeric type', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ type: 1 }));
			expect(result.valid).toBe(false);
		});
	});

	describe('invalid payloads - use_type field', () => {
		it('should reject invalid use_type', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ use_type: 'both' }));
			expect(result.valid).toBe(false);
		});

		it('should reject missing use_type', () => {
			const { use_type, ...payload } = buildValidCreatePayload();
			const result = validateCreateAbilityPayload(payload);
			expect(result.valid).toBe(false);
		});
	});

	describe('invalid payloads - description field', () => {
		it('should reject empty description', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ description: '' }));
			expect(result.valid).toBe(false);
		});

		it('should reject missing description', () => {
			const { description, ...payload } = buildValidCreatePayload();
			const result = validateCreateAbilityPayload(payload);
			expect(result.valid).toBe(false);
		});
	});

	describe('invalid payloads - cost field', () => {
		it('should reject negative cost', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ cost: -1 }));
			expect(result.valid).toBe(false);
		});

		it('should reject non-integer cost', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ cost: 1.5 }));
			expect(result.valid).toBe(false);
		});

		it('should reject non-number cost', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ cost: '50' }));
			expect(result.valid).toBe(false);
		});

		it('should reject missing cost', () => {
			const { cost, ...payload } = buildValidCreatePayload();
			const result = validateCreateAbilityPayload(payload);
			expect(result.valid).toBe(false);
		});
	});

	describe('invalid payloads - is_upgradable field', () => {
		it('should reject non-boolean is_upgradable', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ is_upgradable: 'yes' }));
			expect(result.valid).toBe(false);
		});

		it('should reject missing is_upgradable', () => {
			const { is_upgradable, ...payload } = buildValidCreatePayload();
			const result = validateCreateAbilityPayload(payload);
			expect(result.valid).toBe(false);
		});
	});

	describe('invalid payloads - duration fields', () => {
		it('should reject negative duration_turns', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ duration_turns: -1 }));
			expect(result.valid).toBe(false);
		});

		it('should reject non-integer duration_turns', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ duration_turns: 1.5 }));
			expect(result.valid).toBe(false);
		});

		it('should reject negative duration_hours', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ duration_hours: -2 }));
			expect(result.valid).toBe(false);
		});

		it('should reject invalid duration_type', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ duration_type: 'instant' }));
			expect(result.valid).toBe(false);
		});
	});

	describe('invalid payloads - races field', () => {
		it('should reject non-array races', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ races: 'vampiro' }));
			expect(result.valid).toBe(false);
		});

		it('should reject invalid race value', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ races: ['elfo'] }));
			expect(result.valid).toBe(false);
		});

		it('should reject missing races', () => {
			const { races, ...payload } = buildValidCreatePayload();
			const result = validateCreateAbilityPayload(payload);
			expect(result.valid).toBe(false);
		});
	});

	describe('invalid payloads - sub_races field', () => {
		it('should reject invalid sub_race value', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ sub_races: ['drago'] }));
			expect(result.valid).toBe(false);
		});

		it('should reject non-array sub_races', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ sub_races: 'incubo' }));
			expect(result.valid).toBe(false);
		});
	});

	describe('invalid payloads - skills_modified field', () => {
		it('should reject invalid skill key', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ skills_modified: ['swimming'] }));
			expect(result.valid).toBe(false);
		});

		it('should reject non-array skills_modified', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ skills_modified: 'strength' }));
			expect(result.valid).toBe(false);
		});
	});

	describe('invalid payloads - requirements field', () => {
		it('should reject non-object requirements', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({ requirements: 'invalid' }));
			expect(result.valid).toBe(false);
		});

		it('should reject non-array skills in requirements', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				requirements: { skills: 'strength' }
			}));
			expect(result.valid).toBe(false);
		});

		it('should reject skill requirement with invalid skill key', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				requirements: {
					skills: [{ skill: 'swimming', min_value: 3 }]
				}
			}));
			expect(result.valid).toBe(false);
		});

		it('should reject skill requirement with zero min_value', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				requirements: {
					skills: [{ skill: 'strength', min_value: 0 }]
				}
			}));
			expect(result.valid).toBe(false);
		});

		it('should reject skill requirement with negative min_value', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				requirements: {
					skills: [{ skill: 'strength', min_value: -1 }]
				}
			}));
			expect(result.valid).toBe(false);
		});

		it('should reject skill requirement with non-number min_value', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				requirements: {
					skills: [{ skill: 'strength', min_value: 'three' }]
				}
			}));
			expect(result.valid).toBe(false);
		});

		it('should reject skill requirement that is not an object', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				requirements: {
					skills: ['strength']
				}
			}));
			expect(result.valid).toBe(false);
		});

		it('should reject non-array abilities in requirements', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				requirements: { abilities: 'some ability' }
			}));
			expect(result.valid).toBe(false);
		});

		it('should reject empty string in ability requirements', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				requirements: { abilities: [''] }
			}));
			expect(result.valid).toBe(false);
		});

		it('should reject non-string in ability requirements', () => {
			const result = validateCreateAbilityPayload(buildValidCreatePayload({
				requirements: { abilities: [123] }
			}));
			expect(result.valid).toBe(false);
		});
	});
});

describe('validateUpdateAbilityPayload', () => {
	describe('valid payloads', () => {
		it('should accept a single field update', () => {
			const result = validateUpdateAbilityPayload({ name: 'Updated Name' });
			expect(result.valid).toBe(true);
			expect(result.error).toBeNull();
		});

		it('should accept updating type', () => {
			const result = validateUpdateAbilityPayload({ type: 'flaw' });
			expect(result.valid).toBe(true);
		});

		it('should accept updating use_type', () => {
			const result = validateUpdateAbilityPayload({ use_type: 'passive' });
			expect(result.valid).toBe(true);
		});

		it('should accept updating cost', () => {
			const result = validateUpdateAbilityPayload({ cost: 100 });
			expect(result.valid).toBe(true);
		});

		it('should accept updating is_upgradable', () => {
			const result = validateUpdateAbilityPayload({ is_upgradable: false });
			expect(result.valid).toBe(true);
		});

		it('should accept updating is_active', () => {
			const result = validateUpdateAbilityPayload({ is_active: false });
			expect(result.valid).toBe(true);
		});

		it('should accept updating races', () => {
			const result = validateUpdateAbilityPayload({ races: ['umano', 'gifted'] });
			expect(result.valid).toBe(true);
		});

		it('should accept updating sub_races', () => {
			const result = validateUpdateAbilityPayload({ sub_races: ['lupo'] });
			expect(result.valid).toBe(true);
		});

		it('should accept updating skills_modified', () => {
			const result = validateUpdateAbilityPayload({ skills_modified: ['charisma'] });
			expect(result.valid).toBe(true);
		});

		it('should accept updating requirements', () => {
			const result = validateUpdateAbilityPayload({
				requirements: {
					skills: [{ skill: 'spark', min_value: 5 }]
				}
			});
			expect(result.valid).toBe(true);
		});

		it('should accept updating multiple fields', () => {
			const result = validateUpdateAbilityPayload({
				name: 'New Name',
				cost: 75,
				description: 'New description'
			});
			expect(result.valid).toBe(true);
		});

		it('should accept null duration values', () => {
			const result = validateUpdateAbilityPayload({
				duration_turns: null as unknown as number,
				duration_hours: null as unknown as number,
				duration_type: null as unknown as string
			});
			// null is treated as "skip" for these optional fields
			expect(result.valid).toBe(true);
		});
	});

	describe('invalid payloads', () => {
		it('should reject null payload', () => {
			const result = validateUpdateAbilityPayload(null);
			expect(result.valid).toBe(false);
		});

		it('should reject undefined payload', () => {
			const result = validateUpdateAbilityPayload(undefined);
			expect(result.valid).toBe(false);
		});

		it('should reject empty object (no updatable fields)', () => {
			const result = validateUpdateAbilityPayload({});
			expect(result.valid).toBe(false);
		});

		it('should reject object with only unknown fields', () => {
			const result = validateUpdateAbilityPayload({ foo: 'bar' });
			expect(result.valid).toBe(false);
		});

		it('should reject invalid name when provided', () => {
			const result = validateUpdateAbilityPayload({ name: '' });
			expect(result.valid).toBe(false);
		});

		it('should reject invalid type when provided', () => {
			const result = validateUpdateAbilityPayload({ type: 'legendary' });
			expect(result.valid).toBe(false);
		});

		it('should reject invalid cost when provided', () => {
			const result = validateUpdateAbilityPayload({ cost: -10 });
			expect(result.valid).toBe(false);
		});

		it('should reject non-boolean is_upgradable', () => {
			const result = validateUpdateAbilityPayload({ is_upgradable: 1 });
			expect(result.valid).toBe(false);
		});

		it('should reject non-boolean is_active', () => {
			const result = validateUpdateAbilityPayload({ is_active: 'true' });
			expect(result.valid).toBe(false);
		});

		it('should reject invalid race in races array', () => {
			const result = validateUpdateAbilityPayload({ races: ['elfo'] });
			expect(result.valid).toBe(false);
		});

		it('should reject invalid skill in skills_modified', () => {
			const result = validateUpdateAbilityPayload({ skills_modified: ['flying'] });
			expect(result.valid).toBe(false);
		});

		it('should reject invalid requirements', () => {
			const result = validateUpdateAbilityPayload({
				requirements: { skills: [{ skill: 'invalid', min_value: 1 }] }
			});
			expect(result.valid).toBe(false);
		});
	});
});
