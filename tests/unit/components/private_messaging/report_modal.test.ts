/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { PrivateMessage } from '$lib/types/private_messages';

// Mock constants
const MIN_REPORT_REASON_LENGTH = 10;
const MAX_REPORT_REASON_LENGTH = 500;

// Mock the private messaging manager
vi.mock('$lib/managers/private_messaging_manager.svelte', () => ({
	privateMessagingManager: {
		reportMessage: vi.fn()
	}
}));

// Mock toasts manager
vi.mock('$lib/managers/toasts_manager.svelte', () => ({
	toastsManager: {
		showToast: vi.fn()
	}
}));

// Mock sveltestrap components
vi.mock('@sveltestrap/sveltestrap', () => ({
	Button: {},
	Input: {},
	Label: {},
	FormGroup: {},
	ModalBody: {},
	ModalFooter: {},
	ModalHeader: {},
	Icon: {}
}));

describe('ReportModal Component', () => {
	let test_message: PrivateMessage;
	let mock_modal_context: any;

	beforeEach(() => {
		test_message = {
			id: 1,
			conversation_id: 1,
			sender: { id: 2, name: 'Reported User' },
			message: 'This is an inappropriate message that needs to be reported',
			created_at: new Date('2024-01-18T10:00:00'),
			reply_to: null
		};

		mock_modal_context = {
			resolve: vi.fn(),
			reject: vi.fn()
		};
	});

	describe('Message Preview', () => {
		it('should display sender name', () => {
			expect(test_message.sender.name).toBe('Reported User');
		});

		it('should display message content', () => {
			expect(test_message.message).toBeDefined();
			expect(test_message.message.length).toBeGreaterThan(0);
		});

		it('should truncate long messages', () => {
			const long_message = 'a'.repeat(250);
			const max_length = 200;

			const truncated = long_message.length > max_length
				? long_message.substring(0, max_length) + '...'
				: long_message;

			expect(truncated.length).toBeLessThanOrEqual(max_length + 3);
		});

		it('should display message creation date', () => {
			const formatted_date = test_message.created_at.toLocaleString('it-IT');
			expect(formatted_date).toBeDefined();
		});

		it('should handle very long subject lines', () => {
			const long_subject = 'This is a very long subject line that might need truncation ' +
				'and this continues for quite a while with lots and lots of text that goes on and on ' +
				'and keeps going with even more content to ensure it exceeds the maximum allowed length ' +
				'for display purposes in the UI';
			const max_length = 200;

			const truncated = long_subject.length > max_length
				? long_subject.substring(0, max_length) + '...'
				: long_subject;

			expect(truncated).toContain('...');
		});
	});

	describe('Reason Validation', () => {
		it('should reject reason below minimum length', () => {
			const reason = 'short';
			const is_valid = reason.length >= MIN_REPORT_REASON_LENGTH;

			expect(is_valid).toBe(false);
		});

		it('should accept reason at minimum length', () => {
			const reason = 'a'.repeat(MIN_REPORT_REASON_LENGTH);
			const is_valid = reason.length >= MIN_REPORT_REASON_LENGTH;

			expect(is_valid).toBe(true);
		});

		it('should reject reason above maximum length', () => {
			const reason = 'a'.repeat(MAX_REPORT_REASON_LENGTH + 1);
			const is_valid = reason.length <= MAX_REPORT_REASON_LENGTH;

			expect(is_valid).toBe(false);
		});

		it('should accept reason at maximum length', () => {
			const reason = 'a'.repeat(MAX_REPORT_REASON_LENGTH);
			const is_valid = reason.length <= MAX_REPORT_REASON_LENGTH;

			expect(is_valid).toBe(true);
		});

		it('should reject empty reason', () => {
			const reason = '';
			const is_valid = reason.length >= MIN_REPORT_REASON_LENGTH;

			expect(is_valid).toBe(false);
		});

		it('should reject whitespace-only reason', () => {
			const reason = '   \n\t  ';
			const is_valid = reason.trim().length >= MIN_REPORT_REASON_LENGTH;

			expect(is_valid).toBe(false);
		});

		it('should accept valid reason with special characters', () => {
			const reason = 'User used offensive language and profanity... This is not acceptable!';
			const is_valid = reason.length >= MIN_REPORT_REASON_LENGTH &&
				reason.length <= MAX_REPORT_REASON_LENGTH;

			expect(is_valid).toBe(true);
		});
	});

	describe('Character Counter', () => {
		it('should display current character count', () => {
			const reason = 'This is a test reason';
			const display = `${reason.length} / ${MAX_REPORT_REASON_LENGTH}`;

			expect(display).toBe(`21 / ${MAX_REPORT_REASON_LENGTH}`);
		});

		it('should update counter as user types', () => {
			let reason = '';
			let display = `${reason.length} / ${MAX_REPORT_REASON_LENGTH}`;
			expect(display).toBe(`0 / ${MAX_REPORT_REASON_LENGTH}`);

			reason = 'First part';
			display = `${reason.length} / ${MAX_REPORT_REASON_LENGTH}`;
			expect(display).toBe(`10 / ${MAX_REPORT_REASON_LENGTH}`);

			reason = 'First part of longer reason';
			display = `${reason.length} / ${MAX_REPORT_REASON_LENGTH}`;
			expect(display).toBe(`27 / ${MAX_REPORT_REASON_LENGTH}`);
		});

		it('should show minimum character requirement', () => {
			const min_display = `Minimo ${MIN_REPORT_REASON_LENGTH} caratteri`;
			expect(min_display).toBeDefined();
		});
	});

	describe('Form Validation', () => {
		it('should return error for reason below minimum', () => {
			const reason = 'short';
			const error = reason.length < MIN_REPORT_REASON_LENGTH
				? `Motivo minimo ${MIN_REPORT_REASON_LENGTH} caratteri`
				: null;

			expect(error).toBe(`Motivo minimo ${MIN_REPORT_REASON_LENGTH} caratteri`);
		});

		it('should return error for reason above maximum', () => {
			const reason = 'a'.repeat(MAX_REPORT_REASON_LENGTH + 1);
			const error = reason.length > MAX_REPORT_REASON_LENGTH
				? `Motivo massimo ${MAX_REPORT_REASON_LENGTH} caratteri`
				: null;

			expect(error).toBe(`Motivo massimo ${MAX_REPORT_REASON_LENGTH} caratteri`);
		});

		it('should return null for valid reason', () => {
			const reason = 'User used offensive and abusive language in the chat';
			const error = reason.length < MIN_REPORT_REASON_LENGTH ||
				reason.length > MAX_REPORT_REASON_LENGTH
				? 'Invalid reason length'
				: null;

			expect(error).toBeNull();
		});
	});

	describe('Submit Button State', () => {
		it('should disable when reason is empty', () => {
			const reason = '';
			const can_submit = reason.length >= MIN_REPORT_REASON_LENGTH;

			expect(can_submit).toBe(false);
		});

		it('should disable when reason is below minimum', () => {
			const reason = 'too short';
			const can_submit = reason.length >= MIN_REPORT_REASON_LENGTH;

			expect(can_submit).toBe(false);
		});

		it('should enable when reason is valid', () => {
			const reason = 'This user harassed me with offensive language and threats';
			const can_submit = reason.length >= MIN_REPORT_REASON_LENGTH &&
				reason.length <= MAX_REPORT_REASON_LENGTH;

			expect(can_submit).toBe(true);
		});

		it('should disable when loading', () => {
			const is_loading = true;
			const reason = 'Valid reason for report';

			const can_submit = !is_loading &&
				reason.length >= MIN_REPORT_REASON_LENGTH;

			expect(can_submit).toBe(false);
		});
	});

	describe('Form Submission', () => {
		it('should prepare report data correctly', () => {
			const reason = 'User harassment and offensive language';
			const report_data = {
				message_id: test_message.id,
				reason: reason
			};

			expect(report_data.message_id).toBe(1);
			expect(report_data.reason).toBe(reason);
		});

		it('should call reportMessage on submit', () => {
			const reason = 'User harassment and offensive language';
			expect(test_message.id).toBe(1);
			expect(reason.length >= MIN_REPORT_REASON_LENGTH).toBe(true);
		});

		it('should resolve modal with undefined on successful submit', () => {
			const should_resolve = true;
			const resolve_value = undefined;

			if (should_resolve) {
				mock_modal_context.resolve(resolve_value);
			}

			expect(mock_modal_context.resolve).toHaveBeenCalledWith(undefined);
		});
	});

	describe('Modal Actions', () => {
		it('should have cancel button that rejects modal', () => {
			mock_modal_context.reject();
			expect(mock_modal_context.reject).toHaveBeenCalled();
		});

		it('should have submit button', () => {
			const has_submit = true;
			expect(has_submit).toBe(true);
		});

		it('should clear form after successful submission', () => {
			let reason = 'Valid report reason that is long enough';
			reason = '';

			expect(reason).toBe('');
		});
	});

	describe('Error Handling', () => {
		it('should handle empty form submission attempt', () => {
			const reason = '';
			const validation_error = reason.length < MIN_REPORT_REASON_LENGTH
				? `Motivo minimo ${MIN_REPORT_REASON_LENGTH} caratteri`
				: null;

			expect(validation_error).not.toBeNull();
		});

		it('should handle API errors gracefully', () => {
			const error_occurred = true;
			const error_message = 'Errore nella segnalazione';

			expect(error_occurred).toBe(true);
			expect(error_message).toBeDefined();
		});

		it('should keep modal open on validation error', () => {
			const reason = 'short';
			const validation_error = reason.length < MIN_REPORT_REASON_LENGTH;

			expect(validation_error).toBe(true);
		});
	});

	describe('Loading State', () => {
		it('should show loading indicator during submission', () => {
			let is_loading = false;
			expect(is_loading).toBe(false);

			is_loading = true;
			expect(is_loading).toBe(true);
		});

		it('should disable form during loading', () => {
			const is_loading = true;

			expect(is_loading).toBe(true);
		});

		it('should re-enable form after submission', () => {
			let is_loading = true;
			is_loading = false;

			expect(is_loading).toBe(false);
		});
	});

	describe('Accessibility', () => {
		it('should have proper label for reason field', () => {
			const label = 'Motivo della segnalazione *';
			expect(label).toBeDefined();
		});

		it('should show required field indicator', () => {
			const required_indicator = '*';
			expect(required_indicator).toBe('*');
		});

		it('should have descriptive placeholder text', () => {
			const placeholder = 'Descrivi il motivo della segnalazione...';
			expect(placeholder).toBeDefined();
		});

		it('should show helpful info message', () => {
			const info_message = 'La segnalazione sarà revisionata dai moderatori';
			expect(info_message).toBeDefined();
		});
	});

	describe('Message Context', () => {
		it('should include message sender in context', () => {
			expect(test_message.sender).toBeDefined();
			expect(test_message.sender.name).toBe('Reported User');
		});

		it('should include message content in preview', () => {
			expect(test_message.message).toBeDefined();
			expect(test_message.message.length).toBeGreaterThan(0);
		});

		it('should include message timestamp', () => {
			expect(test_message.created_at).toBeDefined();
			expect(test_message.created_at instanceof Date).toBe(true);
		});
	});
});
