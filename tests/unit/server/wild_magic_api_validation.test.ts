import { describe, it, expect } from 'vitest';

const MIN_ROLL_NUMBER = 1;
const MAX_ROLL_NUMBER = 100;

/**
 * Extracted validation logic from /api/admin/wild-magic PUT endpoint.
 * Tests the server-side validation rules for wild magic effects.
 */

interface WildMagicEffectInput {
	roll_number: number;
	description: string;
}

/**
 * Validates an array of wild magic effect inputs (mirrors server-side logic)
 */
const validateEffects = (effects: WildMagicEffectInput[]): string[] => {
	const seen_roll_numbers = new Set<number>();
	const validation_errors: string[] = [];

	for (let i = 0; i < effects.length; i++) {
		const effect = effects[i];

		if (typeof effect.roll_number !== 'number' || Number.isNaN(effect.roll_number) || effect.roll_number < MIN_ROLL_NUMBER || effect.roll_number > MAX_ROLL_NUMBER) {
			validation_errors.push(`Riga ${i + 1}: il numero del dado deve essere tra ${MIN_ROLL_NUMBER} e ${MAX_ROLL_NUMBER}`);
		}

		if (!effect.description || effect.description.trim().length === 0) {
			validation_errors.push(`Riga ${i + 1} (D${effect.roll_number}): la descrizione non può essere vuota`);
		}

		if (seen_roll_numbers.has(effect.roll_number)) {
			validation_errors.push(`Riga ${i + 1}: il numero ${effect.roll_number} è duplicato`);
		}
		seen_roll_numbers.add(effect.roll_number);
	}

	return validation_errors;
};

describe('Wild Magic API Validation', () => {
	describe('roll_number validation', () => {
		it('should accept roll numbers in the valid range (1-100)', () => {
			const effects = [
				{ roll_number: 1, description: 'Min value' },
				{ roll_number: 50, description: 'Mid value' },
				{ roll_number: 100, description: 'Max value' }
			];

			const errors = validateEffects(effects);

			expect(errors).toHaveLength(0);
		});

		it('should reject roll number below minimum', () => {
			const effects = [{ roll_number: 0, description: 'Too low' }];
			const errors = validateEffects(effects);

			expect(errors).toHaveLength(1);
			expect(errors[0]).toContain('numero del dado');
		});

		it('should reject roll number above maximum', () => {
			const effects = [{ roll_number: 101, description: 'Too high' }];
			const errors = validateEffects(effects);

			expect(errors).toHaveLength(1);
			expect(errors[0]).toContain('numero del dado');
		});

		it('should reject negative roll numbers', () => {
			const effects = [{ roll_number: -5, description: 'Negative' }];
			const errors = validateEffects(effects);

			expect(errors).toHaveLength(1);
		});

		it('should reject NaN roll numbers', () => {
			const effects = [{ roll_number: NaN, description: 'Not a number' }];
			const errors = validateEffects(effects);

			expect(errors).toHaveLength(1);
		});
	});

	describe('description validation', () => {
		it('should accept a valid description', () => {
			const effects = [{ roll_number: 1, description: 'A valid effect' }];
			const errors = validateEffects(effects);

			expect(errors).toHaveLength(0);
		});

		it('should reject empty description', () => {
			const effects = [{ roll_number: 1, description: '' }];
			const errors = validateEffects(effects);

			expect(errors).toHaveLength(1);
			expect(errors[0]).toContain('descrizione non può essere vuota');
		});

		it('should reject whitespace-only description', () => {
			const effects = [{ roll_number: 1, description: '   ' }];
			const errors = validateEffects(effects);

			expect(errors).toHaveLength(1);
			expect(errors[0]).toContain('descrizione non può essere vuota');
		});
	});

	describe('duplicate roll_number validation', () => {
		it('should reject duplicate roll numbers', () => {
			const effects = [
				{ roll_number: 42, description: 'First' },
				{ roll_number: 42, description: 'Duplicate' }
			];

			const errors = validateEffects(effects);

			expect(errors.some((e) => e.includes('duplicato'))).toBe(true);
		});

		it('should allow different roll numbers', () => {
			const effects = [
				{ roll_number: 1, description: 'One' },
				{ roll_number: 2, description: 'Two' },
				{ roll_number: 3, description: 'Three' }
			];

			const errors = validateEffects(effects);

			expect(errors).toHaveLength(0);
		});

		it('should detect multiple duplicate groups', () => {
			const effects = [
				{ roll_number: 1, description: 'A' },
				{ roll_number: 1, description: 'B' },
				{ roll_number: 2, description: 'C' },
				{ roll_number: 2, description: 'D' }
			];

			const errors = validateEffects(effects);
			const duplicate_errors = errors.filter((e) => e.includes('duplicato'));

			expect(duplicate_errors.length).toBe(2);
		});
	});

	describe('multiple errors', () => {
		it('should collect all validation errors from multiple effects', () => {
			const effects = [
				{ roll_number: 0, description: '' },
				{ roll_number: 101, description: 'Valid description' }
			];

			const errors = validateEffects(effects);

			// Row 1: invalid roll_number + empty description
			// Row 2: invalid roll_number
			expect(errors.length).toBe(3);
		});

		it('should return empty array for valid empty input', () => {
			const errors = validateEffects([]);

			expect(errors).toHaveLength(0);
		});
	});
});
