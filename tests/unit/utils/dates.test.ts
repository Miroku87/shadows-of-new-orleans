import { describe, it, expect } from 'vitest';
import {
	getYearMonth,
	getInputDate,
	getInputTime,
	calculateAge,
	formatDate,
	formatDateTimeIT
} from '$lib/utils/dates';

/**
 * Tests for date utility functions
 */
describe('Date Utils', () => {
	describe('getYearMonth', () => {
		it('should return YYYY-MM format', () => {
			const date = new Date('2026-03-15T10:30:00Z');
			const result = getYearMonth(date);

			expect(result).toBe('2026-03');
		});

		it('should handle January correctly', () => {
			const date = new Date('2026-01-01T00:00:00Z');
			const result = getYearMonth(date);

			expect(result).toBe('2026-01');
		});
	});

	describe('getInputDate', () => {
		it('should return YYYY-MM-DD format from Date object', () => {
			const date = new Date(2026, 2, 15); // March 15
			const result = getInputDate(date);

			expect(result).toBe('2026-03-15');
		});

		it('should handle string input', () => {
			const result = getInputDate('2026-06-01T12:00:00');
			const date = new Date('2026-06-01T12:00:00');

			expect(result).toBe(`2026-06-${date.getDate()}`);
		});
	});

	describe('getInputTime', () => {
		it('should return HH:MM:SS format', () => {
			const date = new Date(2026, 0, 1, 14, 30, 45);
			const result = getInputTime(date);

			expect(result).toBe('14:30:45');
		});

		it('should pad single digit hours, minutes, seconds', () => {
			const date = new Date(2026, 0, 1, 5, 3, 7);
			const result = getInputTime(date);

			expect(result).toBe('05:03:07');
		});

		it('should handle string input', () => {
			const date = new Date(2026, 0, 1, 22, 15, 0);
			const result = getInputTime(date.toISOString());

			expect(result).toMatch(/^\d{2}:\d{2}:\d{2}$/);
		});
	});

	describe('calculateAge', () => {
		it('should calculate age correctly', () => {
			const today = new Date();
			const birth_year = today.getFullYear() - 30;
			const birthdate = new Date(birth_year, 0, 1); // January 1st, 30 years ago

			const age = calculateAge(birthdate);

			expect(age).toBe(30);
		});

		it('should subtract 1 if birthday has not passed this year', () => {
			const today = new Date();
			const birth_year = today.getFullYear() - 25;
			// Birthday is in December (future month for most of the year)
			const birthdate = new Date(birth_year, 11, 31);

			const age = calculateAge(birthdate);

			// If today is past Dec 31, age is 25; otherwise 24
			const expected = today.getMonth() === 11 && today.getDate() >= 31 ? 25 : 24;
			expect(age).toBe(expected);
		});

		it('should handle string input', () => {
			const today = new Date();
			const birth_year = today.getFullYear() - 20;
			const birthdate_str = `${birth_year}-01-01`;

			const age = calculateAge(birthdate_str);

			expect(age).toBe(20);
		});
	});

	describe('formatDate', () => {
		it('should format date in Italian locale', () => {
			const date = new Date(2026, 2, 15); // March 15, 2026
			const result = formatDate(date);

			expect(result).toBe('15/03/2026');
		});
	});

	describe('formatDateTimeIT', () => {
		it('should format date and time in Italian format with "alle"', () => {
			const date = new Date(2026, 2, 1, 14, 30, 0); // March 1, 2026 at 14:30
			const result = formatDateTimeIT(date);

			expect(result).toContain('alle');
			expect(result).toContain('14:30');
		});

		it('should handle string input', () => {
			const date_str = new Date(2026, 5, 15, 9, 0, 0).toISOString();
			const result = formatDateTimeIT(date_str);

			expect(result).toContain('alle');
		});

		it('should include date part in Italian locale format', () => {
			const date = new Date(2026, 0, 5, 18, 45, 0); // Jan 5, 2026
			const result = formatDateTimeIT(date);

			// Italian format: DD/MM/YYYY
			expect(result).toMatch(/\d{1,2}\/\d{1,2}\/\d{4}/);
		});

		it('should include time with hours and minutes', () => {
			const date = new Date(2026, 0, 1, 8, 5, 0);
			const result = formatDateTimeIT(date);

			// Time part should have hours and minutes
			expect(result).toMatch(/\d{2}:\d{2}/);
		});
	});
});
