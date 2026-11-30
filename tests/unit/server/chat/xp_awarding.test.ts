import { describe, it, expect } from 'vitest';
import { isMessageEligibleForXp, XP_MESSAGE_MIN_LENGTH, XP_ELIGIBLE_MESSAGE_TYPES } from '$lib/config/experience';
import { MESSAGE_TYPE } from '$lib/types/chat';

describe('isMessageEligibleForXp', () => {
	const LONG_MESSAGE_LENGTH = XP_MESSAGE_MIN_LENGTH;
	const SHORT_MESSAGE_LENGTH = XP_MESSAGE_MIN_LENGTH - 1;

	it('should grant XP for public messages with minimum length', () => {
		expect(isMessageEligibleForXp(MESSAGE_TYPE.PUBLIC, LONG_MESSAGE_LENGTH)).toBe(true);
	});

	it('should grant XP for master_note messages with minimum length', () => {
		expect(isMessageEligibleForXp(MESSAGE_TYPE.MASTER_NOTE, LONG_MESSAGE_LENGTH)).toBe(true);
	});

	it('should grant XP for messages longer than minimum length', () => {
		expect(isMessageEligibleForXp(MESSAGE_TYPE.PUBLIC, LONG_MESSAGE_LENGTH + 100)).toBe(true);
		expect(isMessageEligibleForXp(MESSAGE_TYPE.MASTER_NOTE, LONG_MESSAGE_LENGTH + 100)).toBe(true);
	});

	it('should NOT grant XP for public messages shorter than minimum length', () => {
		expect(isMessageEligibleForXp(MESSAGE_TYPE.PUBLIC, SHORT_MESSAGE_LENGTH)).toBe(false);
	});

	it('should NOT grant XP for master_note messages shorter than minimum length', () => {
		expect(isMessageEligibleForXp(MESSAGE_TYPE.MASTER_NOTE, SHORT_MESSAGE_LENGTH)).toBe(false);
	});

	it('should NOT grant XP for whisper messages regardless of length', () => {
		expect(isMessageEligibleForXp(MESSAGE_TYPE.WHISPER, LONG_MESSAGE_LENGTH)).toBe(false);
	});

	it('should NOT grant XP for offgame_note messages regardless of length', () => {
		expect(isMessageEligibleForXp(MESSAGE_TYPE.OFFGAME_NOTE, LONG_MESSAGE_LENGTH)).toBe(false);
	});

	it('should NOT grant XP for dice_roll_only messages regardless of length', () => {
		expect(isMessageEligibleForXp(MESSAGE_TYPE.DICE_ROLL_ONLY, LONG_MESSAGE_LENGTH)).toBe(false);
	});

	it('should NOT grant XP for dice_roll_only_whisper messages regardless of length', () => {
		expect(isMessageEligibleForXp(MESSAGE_TYPE.DICE_ROLL_ONLY_WHISPER, LONG_MESSAGE_LENGTH)).toBe(false);
	});

	it('should NOT grant XP for zero length messages', () => {
		expect(isMessageEligibleForXp(MESSAGE_TYPE.PUBLIC, 0)).toBe(false);
	});
});

describe('XP_ELIGIBLE_MESSAGE_TYPES', () => {
	it('should include public and master_note', () => {
		expect(XP_ELIGIBLE_MESSAGE_TYPES).toContain('public');
		expect(XP_ELIGIBLE_MESSAGE_TYPES).toContain('master_note');
	});

	it('should NOT include non-eligible types', () => {
		expect(XP_ELIGIBLE_MESSAGE_TYPES).not.toContain('whisper');
		expect(XP_ELIGIBLE_MESSAGE_TYPES).not.toContain('offgame_note');
		expect(XP_ELIGIBLE_MESSAGE_TYPES).not.toContain('dice_roll_only');
		expect(XP_ELIGIBLE_MESSAGE_TYPES).not.toContain('dice_roll_only_whisper');
	});
});
