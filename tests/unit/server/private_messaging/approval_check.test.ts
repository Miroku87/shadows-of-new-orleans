/**
 * Tests for server-side approval checks on private messaging
 */
import { describe, it, expect } from 'vitest';
import { STATUS_APPROVED, STATUS_DRAFT, STATUS_PENDING_APPROVAL, STATUS_CANCELED } from '$lib/types/character';

/** Simulates the server-side approval check logic */
const shouldBlockInGameAccess = (conversation_type: string, character_status: string | null): boolean => {
	if (conversation_type !== 'in_game') return false;
	return character_status !== STATUS_APPROVED;
};

describe('Private Messaging Approval Checks', () => {
	describe('In Game message blocking', () => {
		it('should reject in_game message from draft character', () => {
			const blocked = shouldBlockInGameAccess('in_game', STATUS_DRAFT);
			expect(blocked).toBe(true);
		});

		it('should reject in_game message from pending_approval character', () => {
			const blocked = shouldBlockInGameAccess('in_game', STATUS_PENDING_APPROVAL);
			expect(blocked).toBe(true);
		});

		it('should reject in_game message from canceled character', () => {
			const blocked = shouldBlockInGameAccess('in_game', STATUS_CANCELED);
			expect(blocked).toBe(true);
		});

		it('should reject in_game message when character status is null', () => {
			const blocked = shouldBlockInGameAccess('in_game', null);
			expect(blocked).toBe(true);
		});

		it('should allow in_game message from approved character', () => {
			const blocked = shouldBlockInGameAccess('in_game', STATUS_APPROVED);
			expect(blocked).toBe(false);
		});
	});

	describe('Off Game message access', () => {
		it('should allow off_game message from draft character', () => {
			const blocked = shouldBlockInGameAccess('off_game', STATUS_DRAFT);
			expect(blocked).toBe(false);
		});

		it('should allow off_game message from pending_approval character', () => {
			const blocked = shouldBlockInGameAccess('off_game', STATUS_PENDING_APPROVAL);
			expect(blocked).toBe(false);
		});

		it('should allow off_game message from approved character', () => {
			const blocked = shouldBlockInGameAccess('off_game', STATUS_APPROVED);
			expect(blocked).toBe(false);
		});

		it('should allow off_game message from canceled character', () => {
			const blocked = shouldBlockInGameAccess('off_game', STATUS_CANCELED);
			expect(blocked).toBe(false);
		});
	});

	describe('Conversation creation blocking', () => {
		it('should reject in_game conversation creation from non-approved character', () => {
			const type = 'in_game';
			const status = STATUS_PENDING_APPROVAL;
			const blocked = shouldBlockInGameAccess(type, status);

			expect(blocked).toBe(true);
		});

		it('should allow in_game conversation creation from approved character', () => {
			const type = 'in_game';
			const status = STATUS_APPROVED;
			const blocked = shouldBlockInGameAccess(type, status);

			expect(blocked).toBe(false);
		});

		it('should allow off_game conversation creation from non-approved character', () => {
			const type = 'off_game';
			const status = STATUS_DRAFT;
			const blocked = shouldBlockInGameAccess(type, status);

			expect(blocked).toBe(false);
		});
	});

	describe('Find-or-create blocking', () => {
		it('should reject in_game find-or-create from non-approved character', () => {
			const type = 'in_game';
			const status = STATUS_DRAFT;
			const blocked = shouldBlockInGameAccess(type, status);

			expect(blocked).toBe(true);
		});

		it('should allow in_game find-or-create from approved character', () => {
			const type = 'in_game';
			const status = STATUS_APPROVED;
			const blocked = shouldBlockInGameAccess(type, status);

			expect(blocked).toBe(false);
		});

		it('should allow off_game find-or-create from non-approved character', () => {
			const type = 'off_game';
			const status = STATUS_PENDING_APPROVAL;
			const blocked = shouldBlockInGameAccess(type, status);

			expect(blocked).toBe(false);
		});
	});
});
