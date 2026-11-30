// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-29
//

/**
 * Minimum message length to earn XP (in characters)
 */
export const XP_MESSAGE_MIN_LENGTH = 500;

/**
 * XP gained per qualifying message
 */
export const XP_PER_MESSAGE = 1;

/**
 * Message types that are eligible for XP awarding
 */
export const XP_ELIGIBLE_MESSAGE_TYPES: string[] = ['public', 'master_note'];

/**
 * Checks if a message is eligible for XP awarding based on type and length
 */
export const isMessageEligibleForXp = (message_type: string, message_length: number): boolean => {
	return XP_ELIGIBLE_MESSAGE_TYPES.includes(message_type) && message_length >= XP_MESSAGE_MIN_LENGTH;
};
