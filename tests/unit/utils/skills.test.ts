import { describe, it, expect } from 'vitest';
import { SKILL_LABELS, SKILL_ABBREVIATIONS, SKILL_ABBREVIATIONS_TRANSLATION, VALID_SKILL_KEYS, isValidSkillKey } from '$lib/utils/skills';
import { capitalize } from '$lib/utils/strings';

describe('SKILL_LABELS', () => {
	it('should have Italian translations for all valid skill keys', () => {
		for (const key of VALID_SKILL_KEYS) {
			expect(SKILL_LABELS[key]).toBeDefined();
			expect(SKILL_LABELS[key].length).toBeGreaterThan(0);
		}
	});

	it('should translate all skill names to Italian', () => {
		expect(SKILL_LABELS['strength']).toBe('forza');
		expect(SKILL_LABELS['dexterity']).toBe('destrezza');
		expect(SKILL_LABELS['constitution']).toBe('costituzione');
		expect(SKILL_LABELS['intelligence']).toBe('intelligenza');
		expect(SKILL_LABELS['temperament']).toBe('tempra');
		expect(SKILL_LABELS['charisma']).toBe('carisma');
		expect(SKILL_LABELS['spark']).toBe('scintilla');
	});

	it('should produce capitalized Italian labels when used with capitalize()', () => {
		expect(capitalize(SKILL_LABELS['strength'])).toBe('Forza');
		expect(capitalize(SKILL_LABELS['dexterity'])).toBe('Destrezza');
		expect(capitalize(SKILL_LABELS['spark'])).toBe('Scintilla');
	});

	it('should return undefined for unknown skill keys', () => {
		expect(SKILL_LABELS['unknown_skill']).toBeUndefined();
	});
});

describe('SKILL_ABBREVIATIONS', () => {
	it('should have abbreviations for all valid skill keys', () => {
		for (const key of VALID_SKILL_KEYS) {
			expect(SKILL_ABBREVIATIONS[key]).toBeDefined();
			expect(SKILL_ABBREVIATIONS[key].length).toBe(3);
		}
	});
});

describe('SKILL_ABBREVIATIONS_TRANSLATION', () => {
	it('should reverse-map abbreviations back to English skill keys', () => {
		for (const key of VALID_SKILL_KEYS) {
			const abbreviation = SKILL_ABBREVIATIONS[key];
			expect(SKILL_ABBREVIATIONS_TRANSLATION[abbreviation]).toBe(key);
		}
	});
});

describe('isValidSkillKey', () => {
	it('should return true for valid skill keys', () => {
		for (const key of VALID_SKILL_KEYS) {
			expect(isValidSkillKey(key)).toBe(true);
		}
	});

	it('should return false for invalid skill keys', () => {
		expect(isValidSkillKey('unknown')).toBe(false);
		expect(isValidSkillKey('')).toBe(false);
		expect(isValidSkillKey('STR')).toBe(false);
	});
});
