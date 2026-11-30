import { describe, it, expect } from 'vitest';
import {
	validateCreateSectionPayload,
	validateUpdateSectionPayload,
	validateCreateThreadPayload,
	validateUpdateThreadPayload,
	validateCreateReplyPayload,
	validateUpdateReplyPayload,
	validateUpdateOrderPayload,
	validatePinnedThreadOrderPayload,
	validateReportPayload,
	validateToggleNotificationsPayload,
	validateAllowedCharactersSubset
} from '$lib/server/board/validators';

const DEFAULT_TITLE_MAX = 50;

describe('Board Validators', () => {
	describe('validateCreateSectionPayload', () => {
		it('should accept valid macrosection payload', () => {
			const payload = { type: 'macrosection', title: 'Test Section' };
			expect(validateCreateSectionPayload(payload).valid).toBe(true);
		});

		it('should accept valid subsection payload with parent_id', () => {
			const payload = { type: 'subsection', title: 'Sub Section', parent_id: 1 };
			expect(validateCreateSectionPayload(payload).valid).toBe(true);
		});

		it('should accept payload with optional fields', () => {
			const payload = {
				type: 'macrosection',
				title: 'Test',
				allowed_character_ids: [1, 2, 3],
				moderator_character_ids: [4, 5],
				notifications_enabled: true
			};
			expect(validateCreateSectionPayload(payload).valid).toBe(true);
		});

		it('should reject null payload', () => {
			expect(validateCreateSectionPayload(null).valid).toBe(false);
		});

		it('should reject missing type', () => {
			const payload = { title: 'Test' };
			expect(validateCreateSectionPayload(payload).valid).toBe(false);
		});

		it('should reject invalid type', () => {
			const payload = { type: 'invalid', title: 'Test' };
			expect(validateCreateSectionPayload(payload).valid).toBe(false);
		});

		it('should reject missing title', () => {
			const payload = { type: 'macrosection' };
			expect(validateCreateSectionPayload(payload).valid).toBe(false);
		});

		it('should reject empty title', () => {
			const payload = { type: 'macrosection', title: '   ' };
			expect(validateCreateSectionPayload(payload).valid).toBe(false);
		});

		it('should reject title exceeding max length', () => {
			const payload = { type: 'macrosection', title: 'A'.repeat(101) };
			expect(validateCreateSectionPayload(payload).valid).toBe(false);
		});

		it('should reject subsection without parent_id', () => {
			const payload = { type: 'subsection', title: 'Test' };
			expect(validateCreateSectionPayload(payload).valid).toBe(false);
		});

		it('should reject subsection with invalid parent_id', () => {
			const payload = { type: 'subsection', title: 'Test', parent_id: -1 };
			expect(validateCreateSectionPayload(payload).valid).toBe(false);
		});

		it('should reject macrosection with parent_id', () => {
			const payload = { type: 'macrosection', title: 'Test', parent_id: 1 };
			expect(validateCreateSectionPayload(payload).valid).toBe(false);
		});

		it('should reject invalid allowed_character_ids', () => {
			const payload = { type: 'macrosection', title: 'Test', allowed_character_ids: 'not-array' };
			expect(validateCreateSectionPayload(payload).valid).toBe(false);
		});

		it('should reject allowed_character_ids with negative values', () => {
			const payload = { type: 'macrosection', title: 'Test', allowed_character_ids: [1, -2] };
			expect(validateCreateSectionPayload(payload).valid).toBe(false);
		});

		it('should reject non-boolean notifications_enabled', () => {
			const payload = { type: 'macrosection', title: 'Test', notifications_enabled: 'yes' };
			expect(validateCreateSectionPayload(payload).valid).toBe(false);
		});
	});

	describe('validateUpdateSectionPayload', () => {
		it('should accept payload with title', () => {
			const payload = { title: 'New Title' };
			expect(validateUpdateSectionPayload(payload).valid).toBe(true);
		});

		it('should accept payload with allowed_character_ids', () => {
			const payload = { allowed_character_ids: [1, 2] };
			expect(validateUpdateSectionPayload(payload).valid).toBe(true);
		});

		it('should accept payload with moderator_character_ids', () => {
			const payload = { moderator_character_ids: [1] };
			expect(validateUpdateSectionPayload(payload).valid).toBe(true);
		});

		it('should reject empty payload', () => {
			expect(validateUpdateSectionPayload({}).valid).toBe(false);
		});

		it('should reject null payload', () => {
			expect(validateUpdateSectionPayload(null).valid).toBe(false);
		});

		it('should reject payload with only unknown fields', () => {
			expect(validateUpdateSectionPayload({ unknown_field: 'value' }).valid).toBe(false);
		});
	});

	describe('validateCreateThreadPayload', () => {
		it('should accept valid payload', () => {
			const payload = { section_id: 1, title: 'Thread Title', message: '<p>Content</p>' };
			expect(validateCreateThreadPayload(payload, DEFAULT_TITLE_MAX).valid).toBe(true);
		});

		it('should accept payload with optional fields', () => {
			const payload = {
				section_id: 1,
				title: 'Thread',
				message: 'Hello',
				is_pinned: true,
				allowed_character_ids: [1, 2],
				notifications_enabled: false
			};
			expect(validateCreateThreadPayload(payload, DEFAULT_TITLE_MAX).valid).toBe(true);
		});

		it('should reject missing section_id', () => {
			const payload = { title: 'Test', message: 'Content' };
			expect(validateCreateThreadPayload(payload, DEFAULT_TITLE_MAX).valid).toBe(false);
		});

		it('should reject invalid section_id', () => {
			const payload = { section_id: 0, title: 'Test', message: 'Content' };
			expect(validateCreateThreadPayload(payload, DEFAULT_TITLE_MAX).valid).toBe(false);
		});

		it('should reject title exceeding configured max length', () => {
			const payload = { section_id: 1, title: 'A'.repeat(51), message: 'Content' };
			expect(validateCreateThreadPayload(payload, DEFAULT_TITLE_MAX).valid).toBe(false);
		});

		it('should accept title at exact max length', () => {
			const payload = { section_id: 1, title: 'A'.repeat(50), message: 'Content' };
			expect(validateCreateThreadPayload(payload, DEFAULT_TITLE_MAX).valid).toBe(true);
		});

		it('should reject missing message', () => {
			const payload = { section_id: 1, title: 'Test' };
			expect(validateCreateThreadPayload(payload, DEFAULT_TITLE_MAX).valid).toBe(false);
		});

		it('should reject empty message', () => {
			const payload = { section_id: 1, title: 'Test', message: '   ' };
			expect(validateCreateThreadPayload(payload, DEFAULT_TITLE_MAX).valid).toBe(false);
		});

		it('should reject non-boolean is_pinned', () => {
			const payload = { section_id: 1, title: 'Test', message: 'Content', is_pinned: 1 };
			expect(validateCreateThreadPayload(payload, DEFAULT_TITLE_MAX).valid).toBe(false);
		});
	});

	describe('validateUpdateThreadPayload', () => {
		it('should accept payload with title', () => {
			const payload = { title: 'New Title' };
			expect(validateUpdateThreadPayload(payload, DEFAULT_TITLE_MAX).valid).toBe(true);
		});

		it('should accept payload with message', () => {
			const payload = { message: 'Updated content' };
			expect(validateUpdateThreadPayload(payload, DEFAULT_TITLE_MAX).valid).toBe(true);
		});

		it('should accept payload with is_pinned', () => {
			const payload = { is_pinned: true };
			expect(validateUpdateThreadPayload(payload, DEFAULT_TITLE_MAX).valid).toBe(true);
		});

		it('should reject empty payload', () => {
			expect(validateUpdateThreadPayload({}, DEFAULT_TITLE_MAX).valid).toBe(false);
		});

		it('should reject empty message string', () => {
			const payload = { message: '  ' };
			expect(validateUpdateThreadPayload(payload, DEFAULT_TITLE_MAX).valid).toBe(false);
		});
	});

	describe('validateCreateReplyPayload', () => {
		it('should accept valid payload', () => {
			const payload = { message: 'Reply content' };
			expect(validateCreateReplyPayload(payload).valid).toBe(true);
		});

		it('should accept payload with quoted_message_id', () => {
			const payload = { message: 'Reply', quoted_message_id: 42 };
			expect(validateCreateReplyPayload(payload).valid).toBe(true);
		});

		it('should accept null quoted_message_id', () => {
			const payload = { message: 'Reply', quoted_message_id: null };
			expect(validateCreateReplyPayload(payload).valid).toBe(true);
		});

		it('should reject missing message', () => {
			expect(validateCreateReplyPayload({}).valid).toBe(false);
		});

		it('should reject empty message', () => {
			expect(validateCreateReplyPayload({ message: '' }).valid).toBe(false);
		});

		it('should reject invalid quoted_message_id', () => {
			const payload = { message: 'Reply', quoted_message_id: -1 };
			expect(validateCreateReplyPayload(payload).valid).toBe(false);
		});

		it('should reject non-integer quoted_message_id', () => {
			const payload = { message: 'Reply', quoted_message_id: 1.5 };
			expect(validateCreateReplyPayload(payload).valid).toBe(false);
		});
	});

	describe('validateUpdateReplyPayload', () => {
		it('should accept valid payload', () => {
			expect(validateUpdateReplyPayload({ message: 'Updated' }).valid).toBe(true);
		});

		it('should accept payload with quoted_message_id', () => {
			expect(validateUpdateReplyPayload({ message: 'Updated', quoted_message_id: 5 }).valid).toBe(true);
		});

		it('should accept null quoted_message_id', () => {
			expect(validateUpdateReplyPayload({ message: 'Updated', quoted_message_id: null }).valid).toBe(true);
		});

		it('should reject missing message', () => {
			expect(validateUpdateReplyPayload({}).valid).toBe(false);
		});
	});

	describe('validateUpdateOrderPayload', () => {
		it('should accept valid macrosection order', () => {
			const payload = { type: 'macrosection', order: [1, 2, 3] };
			expect(validateUpdateOrderPayload(payload).valid).toBe(true);
		});

		it('should accept valid subsection order with parent_id', () => {
			const payload = { type: 'subsection', parent_id: 1, order: [4, 5, 6] };
			expect(validateUpdateOrderPayload(payload).valid).toBe(true);
		});

		it('should accept order without type', () => {
			const payload = { order: [1, 2, 3] };
			expect(validateUpdateOrderPayload(payload).valid).toBe(true);
		});

		it('should reject empty order array', () => {
			const payload = { order: [] };
			expect(validateUpdateOrderPayload(payload).valid).toBe(false);
		});

		it('should reject duplicate IDs in order', () => {
			const payload = { order: [1, 2, 1] };
			expect(validateUpdateOrderPayload(payload).valid).toBe(false);
		});

		it('should reject non-array order', () => {
			const payload = { order: 'invalid' };
			expect(validateUpdateOrderPayload(payload).valid).toBe(false);
		});

		it('should reject subsection order without parent_id', () => {
			const payload = { type: 'subsection', order: [1, 2] };
			expect(validateUpdateOrderPayload(payload).valid).toBe(false);
		});

		it('should reject invalid type', () => {
			const payload = { type: 'invalid', order: [1, 2] };
			expect(validateUpdateOrderPayload(payload).valid).toBe(false);
		});
	});

	describe('validatePinnedThreadOrderPayload', () => {
		it('should accept valid payload', () => {
			const payload = { section_id: 1, order: [10, 20, 30] };
			expect(validatePinnedThreadOrderPayload(payload).valid).toBe(true);
		});

		it('should reject missing section_id', () => {
			const payload = { order: [1, 2] };
			expect(validatePinnedThreadOrderPayload(payload).valid).toBe(false);
		});

		it('should reject empty order', () => {
			const payload = { section_id: 1, order: [] };
			expect(validatePinnedThreadOrderPayload(payload).valid).toBe(false);
		});

		it('should reject duplicate IDs', () => {
			const payload = { section_id: 1, order: [1, 1] };
			expect(validatePinnedThreadOrderPayload(payload).valid).toBe(false);
		});
	});

	describe('validateReportPayload', () => {
		it('should accept valid payload with message_id only', () => {
			expect(validateReportPayload({ message_id: 1 }).valid).toBe(true);
		});

		it('should accept valid payload with reason', () => {
			expect(validateReportPayload({ message_id: 1, reason: 'Spam' }).valid).toBe(true);
		});

		it('should accept null reason', () => {
			expect(validateReportPayload({ message_id: 1, reason: null }).valid).toBe(true);
		});

		it('should reject missing message_id', () => {
			expect(validateReportPayload({}).valid).toBe(false);
		});

		it('should reject invalid message_id', () => {
			expect(validateReportPayload({ message_id: 0 }).valid).toBe(false);
		});

		it('should reject non-string reason', () => {
			expect(validateReportPayload({ message_id: 1, reason: 123 }).valid).toBe(false);
		});
	});

	describe('validateToggleNotificationsPayload', () => {
		it('should accept enabled=true', () => {
			expect(validateToggleNotificationsPayload({ enabled: true }).valid).toBe(true);
		});

		it('should accept enabled=false', () => {
			expect(validateToggleNotificationsPayload({ enabled: false }).valid).toBe(true);
		});

		it('should reject missing enabled', () => {
			expect(validateToggleNotificationsPayload({}).valid).toBe(false);
		});

		it('should reject non-boolean enabled', () => {
			expect(validateToggleNotificationsPayload({ enabled: 1 }).valid).toBe(false);
		});

		it('should reject string enabled', () => {
			expect(validateToggleNotificationsPayload({ enabled: 'true' }).valid).toBe(false);
		});
	});

	describe('validateAllowedCharactersSubset', () => {
		it('should accept any child_ids when parent is unrestricted', () => {
			expect(validateAllowedCharactersSubset([1, 2, 3], []).valid).toBe(true);
		});

		it('should accept when child is exact subset', () => {
			expect(validateAllowedCharactersSubset([1, 2], [1, 2, 3]).valid).toBe(true);
		});

		it('should accept when child equals parent', () => {
			expect(validateAllowedCharactersSubset([1, 2, 3], [1, 2, 3]).valid).toBe(true);
		});

		it('should accept empty child_ids', () => {
			expect(validateAllowedCharactersSubset([], [1, 2]).valid).toBe(true);
		});

		it('should reject when child contains IDs not in parent', () => {
			const result = validateAllowedCharactersSubset([1, 2, 99], [1, 2, 3]);
			expect(result.valid).toBe(false);
			expect(result.error).toContain('99');
		});

		it('should list all invalid IDs in error message', () => {
			const result = validateAllowedCharactersSubset([1, 98, 99], [1, 2]);
			expect(result.valid).toBe(false);
			expect(result.error).toContain('98');
			expect(result.error).toContain('99');
		});
	});
});
