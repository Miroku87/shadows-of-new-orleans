// Project: shadows-of-new-orleans
//
// Author(s): Andrea Silvestri
//
// Date: 2026-01-31
//

/**
 * Configuration for password reset rate limiting and security
 */
export const PASSWORD_RESET_CONFIG = {
	/**
	 * Time window for rate limiting in minutes
	 */
	RATE_LIMIT_WINDOW_MINUTES: 15,

	/**
	 * Maximum number of password reset requests allowed per email within the time window
	 */
	RATE_LIMIT_MAX_REQUESTS: 3,

	/**
	 * Minimum length for generated passwords
	 */
	GENERATED_PASSWORD_LENGTH: 8,

	/**
	 * Character set for password generation (alphanumeric only)
	 */
	GENERATED_PASSWORD_CHARSET:
		'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
} as const;
