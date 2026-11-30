// Project: shadows-of-new-orleans
//
// Author(s): Andrea Silvestri
//
// Date: 2026-01-31
//

import { randomBytes } from 'crypto';

/**
 * Generates a cryptographically secure random password
 * @param length - The length of the password (minimum 8 characters)
 * @param charset - The character set to use (default: alphanumeric)
 * @returns A random password string
 */
export const generateRandomPassword = (
	length: number = 8,
	charset: string = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
): string => {
	if (length < 8) {
		throw new Error('Password length must be at least 8 characters');
	}

	if (charset.length === 0) {
		throw new Error('Charset cannot be empty');
	}

	const password_bytes = randomBytes(length);
	let password = '';

	for (let i = 0; i < length; i++) {
		const random_index = password_bytes[i] % charset.length;
		password += charset[random_index];
	}

	// Only enforce character type requirements if using the default charset
	// Custom charsets may not contain all character types
	const is_default_charset = charset === 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

	if (is_default_charset) {
		const has_uppercase = /[A-Z]/.test(password);
		const has_lowercase = /[a-z]/.test(password);
		const has_number = /[0-9]/.test(password);

		if (!has_uppercase || !has_lowercase || !has_number) {
			// Regenerate if missing any required character type
			return generateRandomPassword(length, charset);
		}
	}

	return password;
};
