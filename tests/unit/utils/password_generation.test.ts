// Project: shadows-of-new-orleans
//
// Author(s): Andrea Silvestri
//
// Date: 2026-01-31
//

import { describe, it, expect } from 'vitest';
import { generateRandomPassword } from '$lib/utils/password';

describe('Password Generation', () => {
	it('should generate a password with correct default length', () => {
		const password = generateRandomPassword();
		expect(password.length).toBe(8);
	});

	it('should generate a password with specified length', () => {
		const length = 16;
		const password = generateRandomPassword(length);
		expect(password.length).toBe(length);
	});

	it('should throw error for password length less than 8', () => {
		expect(() => generateRandomPassword(7)).toThrow('Password length must be at least 8 characters');
	});

	it('should generate password with at least one uppercase letter', () => {
		const password = generateRandomPassword();
		expect(/[A-Z]/.test(password)).toBe(true);
	});

	it('should generate password with at least one lowercase letter', () => {
		const password = generateRandomPassword();
		expect(/[a-z]/.test(password)).toBe(true);
	});

	it('should generate password with at least one number', () => {
		const password = generateRandomPassword();
		expect(/[0-9]/.test(password)).toBe(true);
	});

	it('should generate password with only alphanumeric characters', () => {
		const password = generateRandomPassword();
		expect(/^[A-Za-z0-9]+$/.test(password)).toBe(true);
	});

	it('should generate different passwords on each call', () => {
		const passwords = new Set<string>();
		const iterations = 100;

		for (let i = 0; i < iterations; i++) {
			passwords.add(generateRandomPassword());
		}

		expect(passwords.size).toBe(iterations);
	});

	it('should work with custom charset', () => {
		const custom_charset = 'ABCD1234';
		const password = generateRandomPassword(12, custom_charset);

		expect(password.length).toBe(12);
		for (const char of password) {
			expect(custom_charset.includes(char)).toBe(true);
		}
	});

	it('should throw error for empty charset', () => {
		expect(() => generateRandomPassword(8, '')).toThrow('Charset cannot be empty');
	});

	it('should generate strong passwords meeting security requirements', () => {
		for (let i = 0; i < 10; i++) {
			const password = generateRandomPassword(12);

			const has_uppercase = /[A-Z]/.test(password);
			const has_lowercase = /[a-z]/.test(password);
			const has_number = /[0-9]/.test(password);

			expect(has_uppercase).toBe(true);
			expect(has_lowercase).toBe(true);
			expect(has_number).toBe(true);
			expect(password.length).toBe(12);
		}
	});
});
