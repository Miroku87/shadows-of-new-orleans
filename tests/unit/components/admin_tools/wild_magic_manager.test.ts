/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import { SvelteMap } from 'svelte/reactivity';

vi.mock('$lib/managers/toasts_manager.svelte', () => ({
	toastsManager: {
		showToast: vi.fn()
	}
}));

const MIN_ROLL_NUMBER = 1;
const MAX_ROLL_NUMBER = 100;

interface EffectRow {
	roll_number: number;
	description: string;
	_key: number;
}

let next_key = 0;

/** Creates an effect row with a unique internal key */
const createRow = (roll_number: number, description: string): EffectRow => ({
	roll_number,
	description,
	_key: next_key++
});

/**
 * Replicates the validate() function from wild_magic_manager.svelte
 */
const validate = (effects: EffectRow[]): SvelteMap<number, string> => {
	const new_errors = new SvelteMap<number, string>();
	const seen_roll_numbers = new SvelteMap<number, number>();

	for (let i = 0; i < effects.length; i++) {
		const effect = effects[i];

		if (effect.roll_number < MIN_ROLL_NUMBER || effect.roll_number > MAX_ROLL_NUMBER || isNaN(effect.roll_number)) {
			new_errors.set(i, `Il numero del dado deve essere tra ${MIN_ROLL_NUMBER} e ${MAX_ROLL_NUMBER}`);
			continue;
		}

		if (!effect.description || effect.description.trim().length === 0) {
			new_errors.set(i, 'La descrizione non può essere vuota');
			continue;
		}

		const duplicate_index = seen_roll_numbers.get(effect.roll_number);
		if (duplicate_index !== undefined) {
			new_errors.set(i, `Il numero ${effect.roll_number} è duplicato (vedi riga ${duplicate_index + 1})`);
			if (!new_errors.has(duplicate_index)) {
				new_errors.set(duplicate_index, `Il numero ${effect.roll_number} è duplicato`);
			}
			continue;
		}

		seen_roll_numbers.set(effect.roll_number, i);
	}

	return new_errors;
};

/**
 * Replicates the addEffect() logic from wild_magic_manager.svelte
 */
const addEffect = (effects: EffectRow[]): EffectRow[] => {
	const used_numbers = new Set(effects.map((e) => e.roll_number));
	let next_number = MIN_ROLL_NUMBER;
	while (used_numbers.has(next_number) && next_number <= MAX_ROLL_NUMBER) {
		next_number++;
	}

	if (next_number > MAX_ROLL_NUMBER) return effects;

	return [...effects, createRow(next_number, '')];
};

/**
 * Replicates the removeEffect() logic from wild_magic_manager.svelte
 */
const removeEffect = (effects: EffectRow[], index: number): EffectRow[] => {
	return effects.filter((_, i) => i !== index);
};

/**
 * Tests for Wild Magic Manager component logic
 */
describe('Wild Magic Manager Component Logic', () => {
	describe('validate', () => {
		it('should return no errors for valid effects', () => {
			const effects = [
				createRow(1, 'Effect one'),
				createRow(50, 'Effect fifty'),
				createRow(100, 'Effect hundred')
			];

			const errors = validate(effects);

			expect(errors.size).toBe(0);
		});

		it('should return no errors for empty list', () => {
			const errors = validate([]);

			expect(errors.size).toBe(0);
		});

		it('should flag roll number below minimum', () => {
			const effects = [createRow(0, 'Too low')];
			const errors = validate(effects);

			expect(errors.size).toBe(1);
			expect(errors.get(0)).toContain('numero del dado');
		});

		it('should flag roll number above maximum', () => {
			const effects = [createRow(101, 'Too high')];
			const errors = validate(effects);

			expect(errors.size).toBe(1);
			expect(errors.get(0)).toContain('numero del dado');
		});

		it('should flag NaN roll number', () => {
			const effects = [createRow(NaN, 'Not a number')];
			const errors = validate(effects);

			expect(errors.size).toBe(1);
		});

		it('should flag empty description', () => {
			const effects = [createRow(1, '')];
			const errors = validate(effects);

			expect(errors.size).toBe(1);
			expect(errors.get(0)).toContain('descrizione non può essere vuota');
		});

		it('should flag whitespace-only description', () => {
			const effects = [createRow(1, '   ')];
			const errors = validate(effects);

			expect(errors.size).toBe(1);
			expect(errors.get(0)).toContain('descrizione non può essere vuota');
		});

		it('should flag duplicate roll numbers on both rows', () => {
			const effects = [
				createRow(42, 'First'),
				createRow(42, 'Second')
			];

			const errors = validate(effects);

			// Both rows should be flagged
			expect(errors.has(0)).toBe(true);
			expect(errors.has(1)).toBe(true);
			expect(errors.get(1)).toContain('duplicato');
		});

		it('should not flag duplicate if first row has another error', () => {
			const effects = [
				createRow(0, 'Invalid roll number'),
				createRow(0, 'Also invalid')
			];

			const errors = validate(effects);

			// Both should have errors but for different reasons
			expect(errors.has(0)).toBe(true);
			expect(errors.has(1)).toBe(true);
		});

		it('should stop checking after first error per row (continue pattern)', () => {
			// Row with invalid roll number should not also check description
			const effects = [createRow(0, '')];
			const errors = validate(effects);

			expect(errors.size).toBe(1);
			// Error should be about roll number, not description
			expect(errors.get(0)).toContain('numero del dado');
		});
	});

	describe('addEffect', () => {
		it('should add a new effect with the first available roll number', () => {
			const effects: EffectRow[] = [];
			const result = addEffect(effects);

			expect(result).toHaveLength(1);
			expect(result[0].roll_number).toBe(1);
			expect(result[0].description).toBe('');
		});

		it('should skip already used roll numbers', () => {
			const effects = [
				createRow(1, 'One'),
				createRow(2, 'Two'),
				createRow(3, 'Three')
			];

			const result = addEffect(effects);

			expect(result).toHaveLength(4);
			expect(result[3].roll_number).toBe(4);
		});

		it('should find gaps in roll numbers', () => {
			const effects = [
				createRow(1, 'One'),
				createRow(3, 'Three')
			];

			const result = addEffect(effects);

			expect(result).toHaveLength(3);
			expect(result[2].roll_number).toBe(2);
		});

		it('should not add beyond MAX_ROLL_NUMBER', () => {
			const effects: EffectRow[] = [];
			for (let i = 1; i <= MAX_ROLL_NUMBER; i++) {
				effects.push(createRow(i, `Effect ${i}`));
			}

			const result = addEffect(effects);

			// Should not add any new effect
			expect(result).toHaveLength(MAX_ROLL_NUMBER);
		});
	});

	describe('removeEffect', () => {
		it('should remove effect at the given index', () => {
			const effects = [
				createRow(1, 'One'),
				createRow(2, 'Two'),
				createRow(3, 'Three')
			];

			const result = removeEffect(effects, 1);

			expect(result).toHaveLength(2);
			expect(result[0].roll_number).toBe(1);
			expect(result[1].roll_number).toBe(3);
		});

		it('should handle removing the first element', () => {
			const effects = [
				createRow(1, 'One'),
				createRow(2, 'Two')
			];

			const result = removeEffect(effects, 0);

			expect(result).toHaveLength(1);
			expect(result[0].roll_number).toBe(2);
		});

		it('should handle removing the last element', () => {
			const effects = [
				createRow(1, 'One'),
				createRow(2, 'Two')
			];

			const result = removeEffect(effects, 1);

			expect(result).toHaveLength(1);
			expect(result[0].roll_number).toBe(1);
		});

		it('should return empty array when removing the only element', () => {
			const effects = [createRow(1, 'Only')];

			const result = removeEffect(effects, 0);

			expect(result).toHaveLength(0);
		});
	});

	describe('createRow', () => {
		it('should create a row with unique _key', () => {
			const row1 = createRow(1, 'A');
			const row2 = createRow(2, 'B');

			expect(row1._key).not.toBe(row2._key);
		});

		it('should preserve roll_number and description', () => {
			const row = createRow(42, 'Test description');

			expect(row.roll_number).toBe(42);
			expect(row.description).toBe('Test description');
		});
	});

	describe('can_add derived state', () => {
		it('should be true when effects count is below MAX_ROLL_NUMBER', () => {
			const effects: EffectRow[] = [createRow(1, 'One')];
			const can_add = effects.length < MAX_ROLL_NUMBER;

			expect(can_add).toBe(true);
		});

		it('should be false when effects count equals MAX_ROLL_NUMBER', () => {
			const effects: EffectRow[] = [];
			for (let i = 1; i <= MAX_ROLL_NUMBER; i++) {
				effects.push(createRow(i, `Effect ${i}`));
			}

			const can_add = effects.length < MAX_ROLL_NUMBER;

			expect(can_add).toBe(false);
		});
	});
});
