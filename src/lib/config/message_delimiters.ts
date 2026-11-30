/**
 * Message delimiters for special strings
 * This configuration is shared between client and server
 */
export const MESSAGE_DELIMITERS = {
	DIALOGUE_START: '<',
	DIALOGUE_END: '>',
	ABILITY_START: '[',
	ABILITY_END: ']',
	ITEM_START: '{',
	ITEM_END: '}',
	MENTION_START: '@',
	MENTION_END: '@',
	FREE_TAG_START: '«',
	FREE_TAG_END: '»'
} as const;

/**
 * Type for delimiter keys
 */
export type MessageDelimiterKey = keyof typeof MESSAGE_DELIMITERS;
