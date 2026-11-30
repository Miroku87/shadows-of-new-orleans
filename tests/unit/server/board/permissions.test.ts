import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
	canCreateSection,
	canDeleteSection,
	canEditSection,
	canManageModerators,
	canEditThread,
	canDeleteThread,
	canEditReply,
	canDeleteReply,
	canPinThread,
	canSetAllowedCharacters,
	canViewSection,
	canViewThread,
	isWithinEditTimeLimit,
	isEffectiveModerator,
	getEditDenialReason
} from '$lib/server/board/permissions';
import type { BoardUser, ContentPermissionContext } from '$lib/server/board/permissions';

// ===== Test fixtures =====

const ADMIN_USER: BoardUser = { role: 'admin', is_master: true, is_admin: true };
const MASTER_USER: BoardUser = { role: 'master', is_master: true, is_admin: false };
const PLAYER_USER: BoardUser = { role: 'player', is_master: false, is_admin: false };

const CHARACTER_ID = 10;
const OTHER_CHARACTER_ID = 20;
const MODERATOR_CHARACTER_ID = 30;

const EDIT_TIME_LIMIT = 300; // 5 minutes

const makeContext = (author_id: number | null, minutes_ago: number): ContentPermissionContext => ({
	author_character_id: author_id,
	created_at: new Date(Date.now() - minutes_ago * 60 * 1000)
});

describe('Board Permissions', () => {
	describe('canCreateSection', () => {
		it('should allow admin to create sections', () => {
			expect(canCreateSection(ADMIN_USER)).toBe(true);
		});

		it('should deny master from creating sections', () => {
			expect(canCreateSection(MASTER_USER)).toBe(false);
		});

		it('should deny player from creating sections', () => {
			expect(canCreateSection(PLAYER_USER)).toBe(false);
		});
	});

	describe('canDeleteSection', () => {
		it('should allow admin to delete sections', () => {
			expect(canDeleteSection(ADMIN_USER)).toBe(true);
		});

		it('should deny master from deleting sections', () => {
			expect(canDeleteSection(MASTER_USER)).toBe(false);
		});

		it('should deny player from deleting sections', () => {
			expect(canDeleteSection(PLAYER_USER)).toBe(false);
		});
	});

	describe('canEditSection', () => {
		const section_mods = [MODERATOR_CHARACTER_ID];
		const parent_mods: number[] = [];

		it('should allow admin regardless of moderator status', () => {
			expect(canEditSection(ADMIN_USER, section_mods, parent_mods, OTHER_CHARACTER_ID)).toBe(true);
		});

		it('should deny master from editing sections', () => {
			expect(canEditSection(MASTER_USER, section_mods, parent_mods, OTHER_CHARACTER_ID)).toBe(false);
		});

		it('should deny section moderator from editing sections', () => {
			expect(canEditSection(PLAYER_USER, section_mods, parent_mods, MODERATOR_CHARACTER_ID)).toBe(false);
		});

		it('should deny parent section moderator from editing sections', () => {
			const parent_mods_with_char = [CHARACTER_ID];
			expect(canEditSection(PLAYER_USER, [], parent_mods_with_char, CHARACTER_ID)).toBe(false);
		});

		it('should deny player who is not a moderator', () => {
			expect(canEditSection(PLAYER_USER, section_mods, parent_mods, CHARACTER_ID)).toBe(false);
		});
	});

	describe('canManageModerators', () => {
		it('should allow admin', () => {
			expect(canManageModerators(ADMIN_USER)).toBe(true);
		});

		it('should deny master', () => {
			expect(canManageModerators(MASTER_USER)).toBe(false);
		});

		it('should deny player', () => {
			expect(canManageModerators(PLAYER_USER)).toBe(false);
		});
	});

	describe('canEditThread', () => {
		const moderator_ids = [MODERATOR_CHARACTER_ID];

		it('should allow admin', () => {
			const context = makeContext(OTHER_CHARACTER_ID, 999);
			expect(canEditThread(ADMIN_USER, context, CHARACTER_ID, moderator_ids, EDIT_TIME_LIMIT)).toBe(true);
		});

		it('should allow master', () => {
			const context = makeContext(OTHER_CHARACTER_ID, 999);
			expect(canEditThread(MASTER_USER, context, CHARACTER_ID, moderator_ids, EDIT_TIME_LIMIT)).toBe(true);
		});

		it('should allow moderator', () => {
			const context = makeContext(OTHER_CHARACTER_ID, 999);
			expect(canEditThread(PLAYER_USER, context, MODERATOR_CHARACTER_ID, moderator_ids, EDIT_TIME_LIMIT)).toBe(true);
		});

		it('should allow author within time limit', () => {
			const context = makeContext(CHARACTER_ID, 1); // 1 minute ago
			expect(canEditThread(PLAYER_USER, context, CHARACTER_ID, [], EDIT_TIME_LIMIT)).toBe(true);
		});

		it('should deny author beyond time limit', () => {
			const context = makeContext(CHARACTER_ID, 10); // 10 minutes ago, limit is 5
			expect(canEditThread(PLAYER_USER, context, CHARACTER_ID, [], EDIT_TIME_LIMIT)).toBe(false);
		});

		it('should deny non-author player', () => {
			const context = makeContext(OTHER_CHARACTER_ID, 1);
			expect(canEditThread(PLAYER_USER, context, CHARACTER_ID, [], EDIT_TIME_LIMIT)).toBe(false);
		});
	});

	describe('canDeleteThread', () => {
		it('should delegate to canEditThread logic', () => {
			const context = makeContext(CHARACTER_ID, 1);
			expect(canDeleteThread(PLAYER_USER, context, CHARACTER_ID, [], EDIT_TIME_LIMIT)).toBe(true);

			const old_context = makeContext(CHARACTER_ID, 10);
			expect(canDeleteThread(PLAYER_USER, old_context, CHARACTER_ID, [], EDIT_TIME_LIMIT)).toBe(false);
		});
	});

	describe('canEditReply', () => {
		it('should delegate to canEditThread logic', () => {
			const context = makeContext(CHARACTER_ID, 1);
			expect(canEditReply(PLAYER_USER, context, CHARACTER_ID, [], EDIT_TIME_LIMIT)).toBe(true);
		});
	});

	describe('canDeleteReply', () => {
		it('should delegate to canEditThread logic', () => {
			const context = makeContext(CHARACTER_ID, 1);
			expect(canDeleteReply(PLAYER_USER, context, CHARACTER_ID, [], EDIT_TIME_LIMIT)).toBe(true);
		});
	});

	describe('canPinThread', () => {
		const moderator_ids = [MODERATOR_CHARACTER_ID];

		it('should allow admin', () => {
			expect(canPinThread(ADMIN_USER, CHARACTER_ID, moderator_ids)).toBe(true);
		});

		it('should allow master', () => {
			expect(canPinThread(MASTER_USER, CHARACTER_ID, moderator_ids)).toBe(true);
		});

		it('should allow moderator', () => {
			expect(canPinThread(PLAYER_USER, MODERATOR_CHARACTER_ID, moderator_ids)).toBe(true);
		});

		it('should deny player who is not a moderator', () => {
			expect(canPinThread(PLAYER_USER, CHARACTER_ID, moderator_ids)).toBe(false);
		});
	});

	describe('canSetAllowedCharacters', () => {
		it('should delegate to canPinThread logic', () => {
			const moderator_ids = [MODERATOR_CHARACTER_ID];
			expect(canSetAllowedCharacters(PLAYER_USER, MODERATOR_CHARACTER_ID, moderator_ids)).toBe(true);
			expect(canSetAllowedCharacters(PLAYER_USER, CHARACTER_ID, moderator_ids)).toBe(false);
		});
	});

	describe('canViewSection', () => {
		it('should always allow admin', () => {
			expect(canViewSection(ADMIN_USER, [OTHER_CHARACTER_ID], CHARACTER_ID)).toBe(true);
		});

		it('should always allow master', () => {
			expect(canViewSection(MASTER_USER, [OTHER_CHARACTER_ID], CHARACTER_ID)).toBe(true);
		});

		it('should allow anyone when allowed_characters is empty', () => {
			expect(canViewSection(PLAYER_USER, [], CHARACTER_ID)).toBe(true);
		});

		it('should allow player in allowed list', () => {
			expect(canViewSection(PLAYER_USER, [CHARACTER_ID, OTHER_CHARACTER_ID], CHARACTER_ID)).toBe(true);
		});

		it('should deny player not in allowed list', () => {
			expect(canViewSection(PLAYER_USER, [OTHER_CHARACTER_ID], CHARACTER_ID)).toBe(false);
		});
	});

	describe('canViewThread', () => {
		it('should always allow admin', () => {
			expect(canViewThread(ADMIN_USER, [OTHER_CHARACTER_ID], [OTHER_CHARACTER_ID], [OTHER_CHARACTER_ID], CHARACTER_ID)).toBe(true);
		});

		it('should always allow master', () => {
			expect(canViewThread(MASTER_USER, [OTHER_CHARACTER_ID], [OTHER_CHARACTER_ID], [OTHER_CHARACTER_ID], CHARACTER_ID)).toBe(true);
		});

		it('should allow when all levels are unrestricted', () => {
			expect(canViewThread(PLAYER_USER, [], [], [], CHARACTER_ID)).toBe(true);
		});

		it('should deny when blocked at macro level', () => {
			expect(canViewThread(PLAYER_USER, [], [], [OTHER_CHARACTER_ID], CHARACTER_ID)).toBe(false);
		});

		it('should deny when blocked at section level', () => {
			expect(canViewThread(PLAYER_USER, [], [OTHER_CHARACTER_ID], [], CHARACTER_ID)).toBe(false);
		});

		it('should deny when blocked at thread level', () => {
			expect(canViewThread(PLAYER_USER, [OTHER_CHARACTER_ID], [], [], CHARACTER_ID)).toBe(false);
		});

		it('should allow when character is in all restricted levels', () => {
			expect(canViewThread(PLAYER_USER, [CHARACTER_ID], [CHARACTER_ID], [CHARACTER_ID], CHARACTER_ID)).toBe(true);
		});

		it('should deny when character passes macro and section but not thread', () => {
			expect(canViewThread(PLAYER_USER, [OTHER_CHARACTER_ID], [CHARACTER_ID], [CHARACTER_ID], CHARACTER_ID)).toBe(false);
		});
	});

	describe('isWithinEditTimeLimit', () => {
		it('should return true when within limit', () => {
			const created_at = new Date(Date.now() - 60 * 1000); // 1 minute ago
			expect(isWithinEditTimeLimit(created_at, EDIT_TIME_LIMIT)).toBe(true);
		});

		it('should return false when beyond limit', () => {
			const created_at = new Date(Date.now() - 600 * 1000); // 10 minutes ago
			expect(isWithinEditTimeLimit(created_at, EDIT_TIME_LIMIT)).toBe(false);
		});

		it('should return true when exactly at the limit boundary (just under)', () => {
			const created_at = new Date(Date.now() - (EDIT_TIME_LIMIT * 1000 - 100)); // 100ms before limit
			expect(isWithinEditTimeLimit(created_at, EDIT_TIME_LIMIT)).toBe(true);
		});

		it('should return false when exactly at the limit', () => {
			const created_at = new Date(Date.now() - EDIT_TIME_LIMIT * 1000);
			expect(isWithinEditTimeLimit(created_at, EDIT_TIME_LIMIT)).toBe(false);
		});
	});

	describe('isEffectiveModerator', () => {
		it('should return true for direct section moderator', () => {
			expect(isEffectiveModerator(CHARACTER_ID, [CHARACTER_ID], [])).toBe(true);
		});

		it('should return true for parent section moderator', () => {
			expect(isEffectiveModerator(CHARACTER_ID, [], [CHARACTER_ID])).toBe(true);
		});

		it('should return true when in both lists', () => {
			expect(isEffectiveModerator(CHARACTER_ID, [CHARACTER_ID], [CHARACTER_ID])).toBe(true);
		});

		it('should return false when not in any list', () => {
			expect(isEffectiveModerator(CHARACTER_ID, [OTHER_CHARACTER_ID], [MODERATOR_CHARACTER_ID])).toBe(false);
		});

		it('should return false for empty lists', () => {
			expect(isEffectiveModerator(CHARACTER_ID, [], [])).toBe(false);
		});
	});

	describe('getEditDenialReason', () => {
		const moderator_ids = [MODERATOR_CHARACTER_ID];

		it('should return null (allowed) for admin', () => {
			const context = makeContext(OTHER_CHARACTER_ID, 999);
			expect(getEditDenialReason(ADMIN_USER, context, CHARACTER_ID, moderator_ids, EDIT_TIME_LIMIT)).toBeNull();
		});

		it('should return null (allowed) for master', () => {
			const context = makeContext(OTHER_CHARACTER_ID, 999);
			expect(getEditDenialReason(MASTER_USER, context, CHARACTER_ID, moderator_ids, EDIT_TIME_LIMIT)).toBeNull();
		});

		it('should return null (allowed) for moderator', () => {
			const context = makeContext(OTHER_CHARACTER_ID, 999);
			expect(getEditDenialReason(PLAYER_USER, context, MODERATOR_CHARACTER_ID, moderator_ids, EDIT_TIME_LIMIT)).toBeNull();
		});

		it('should return null (allowed) for author within time limit', () => {
			const context = makeContext(CHARACTER_ID, 1); // 1 minute ago
			expect(getEditDenialReason(PLAYER_USER, context, CHARACTER_ID, [], EDIT_TIME_LIMIT)).toBeNull();
		});

		it('should return time limit message for author beyond time limit', () => {
			const context = makeContext(CHARACTER_ID, 10); // 10 minutes ago, limit is 5
			const reason = getEditDenialReason(PLAYER_USER, context, CHARACTER_ID, [], EDIT_TIME_LIMIT);
			expect(reason).not.toBeNull();
			expect(reason).toContain('tempo limite');
		});

		it('should return generic denial for non-author non-moderator player', () => {
			const context = makeContext(OTHER_CHARACTER_ID, 1);
			const reason = getEditDenialReason(PLAYER_USER, context, CHARACTER_ID, [], EDIT_TIME_LIMIT);
			expect(reason).not.toBeNull();
			expect(reason).toContain('Non autorizzato');
		});
	});
});
