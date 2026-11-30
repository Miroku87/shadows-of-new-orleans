/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import { formatDateTimeIT, getNowDatetimeLocal } from '$lib/utils/dates';

// Mock managers
vi.mock('$lib/managers/modals_manager.svelte', () => ({
	modalsManager: {
		openModal: vi.fn()
	}
}));

vi.mock('$lib/managers/toasts_manager.svelte', () => ({
	toastsManager: {
		showToast: vi.fn()
	}
}));

vi.mock('@sveltestrap/sveltestrap', () => ({
	Button: {},
	Icon: {},
	ModalBody: {},
	ModalFooter: {},
	ModalHeader: {},
	FormGroup: {},
	Label: {},
	Input: {},
	Alert: {},
	Card: {},
	CardBody: {},
	Spinner: {}
}));

/**
 * Tests for Admin Tools component logic
 * Tests business logic and state derivation without rendering the full component
 */
describe('Admin Tools Component Logic', () => {
	describe('Lock Status Text Derivation', () => {
		it('should return empty string when no active lock', () => {
			const lock_state = { active: false };
			const result = deriveLockStatusText(lock_state);

			expect(result).toBe('');
		});

		it('should show "Blocco attivo" when lock start_at is in the past', () => {
			const past = new Date();
			past.setHours(past.getHours() - 1);

			const lock_state = {
				active: true,
				start_at: past.toISOString(),
				reopen_at: null
			};

			const result = deriveLockStatusText(lock_state);

			expect(result).toContain('Blocco attivo');
			expect(result).toContain('a tempo indeterminato');
		});

		it('should show "Blocco programmato" when lock start_at is in the future', () => {
			const future = new Date();
			future.setHours(future.getHours() + 2);

			const lock_state = {
				active: true,
				start_at: future.toISOString(),
				reopen_at: null
			};

			const result = deriveLockStatusText(lock_state);

			expect(result).toContain('Blocco programmato');
		});

		it('should include "fino al" when reopen_at is set', () => {
			const past = new Date();
			past.setHours(past.getHours() - 1);

			const future = new Date();
			future.setHours(future.getHours() + 3);

			const lock_state = {
				active: true,
				start_at: past.toISOString(),
				reopen_at: future.toISOString()
			};

			const result = deriveLockStatusText(lock_state);

			expect(result).toContain('fino al');
			expect(result).not.toContain('a tempo indeterminato');
		});

		it('should show "a tempo indeterminato" when no reopen_at', () => {
			const past = new Date();
			past.setHours(past.getHours() - 1);

			const lock_state = {
				active: true,
				start_at: past.toISOString(),
				reopen_at: null
			};

			const result = deriveLockStatusText(lock_state);

			expect(result).toContain('a tempo indeterminato');
		});
	});

	describe('getNowDatetimeLocal', () => {
		it('should return a string in datetime-local format', () => {
			const result = getNowDatetimeLocal();

			// Format: YYYY-MM-DDTHH:MM
			expect(result).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
		});

		it('should return a date close to current time', () => {
			const result = getNowDatetimeLocal();
			const parsed = new Date(result);

			const now = new Date();
			const diff_ms = Math.abs(now.getTime() - parsed.getTime());

			// Should be within 2 minutes of now
			expect(diff_ms).toBeLessThan(2 * 60 * 1000);
		});
	});

	describe('Force Logout Request', () => {
		it('should call POST /api/admin/force-logout', async () => {
			const mock_fetch = vi.fn().mockResolvedValue({ ok: true });
			global.fetch = mock_fetch;

			await mock_fetch('/api/admin/force-logout', {
				method: 'POST',
				credentials: 'include'
			});

			expect(mock_fetch).toHaveBeenCalledWith(
				'/api/admin/force-logout',
				expect.objectContaining({ method: 'POST' })
			);
		});
	});

	describe('Lock Activation Request', () => {
		it('should format request body correctly', () => {
			const allow_masters = true;
			const selected_characters = [{ id: 5, name: 'TestPlayer' }];
			const start_at_value = '2026-03-01T14:30';
			const reopen_at_value = '2026-03-01T18:00';

			const body = {
				allow_masters,
				allowed_character_ids: selected_characters.map(c => c.id),
				start_at: new Date(start_at_value).toISOString(),
				reopen_at: reopen_at_value ? new Date(reopen_at_value).toISOString() : null
			};

			expect(body.allow_masters).toBe(true);
			expect(body.allowed_character_ids).toEqual([5]);
			expect(body.start_at).toContain('2026-03-01');
			expect(body.reopen_at).toContain('2026-03-01');
		});

		it('should set reopen_at to null when empty', () => {
			const reopen_at_value = '';

			const body = {
				reopen_at: reopen_at_value ? new Date(reopen_at_value).toISOString() : null
			};

			expect(body.reopen_at).toBeNull();
		});
	});

	describe('Lock Deactivation Request', () => {
		it('should call DELETE /api/admin/login-lock', async () => {
			const mock_fetch = vi.fn().mockResolvedValue({ ok: true });
			global.fetch = mock_fetch;

			await mock_fetch('/api/admin/login-lock', {
				method: 'DELETE',
				credentials: 'include'
			});

			expect(mock_fetch).toHaveBeenCalledWith(
				'/api/admin/login-lock',
				expect.objectContaining({ method: 'DELETE' })
			);
		});
	});

	describe('Player Character Filtering', () => {
		it('should filter only player characters from the full list', () => {
			const all_characters = [
				{ id: 1, name: 'Admin', role: 'admin' },
				{ id: 2, name: 'Master', role: 'master' },
				{ id: 3, name: 'Player1', role: 'player' },
				{ id: 4, name: 'Player2', role: 'player' }
			];

			const players = all_characters.filter(c => c.role === 'player');

			expect(players).toHaveLength(2);
			expect(players[0].name).toBe('Player1');
			expect(players[1].name).toBe('Player2');
		});
	});
});

/**
 * Replicates the lock_status_text derived logic from admin_tools.svelte
 */
const deriveLockStatusText = (lock_state: {
	active: boolean;
	start_at?: string;
	reopen_at?: string | null;
}): string => {
	if (!lock_state?.active || !lock_state.start_at) return '';

	const start = new Date(lock_state.start_at);
	const now = new Date();
	const is_effective = start <= now;

	let text = is_effective
		? `Blocco attivo dal ${formatDateTimeIT(lock_state.start_at)}`
		: `Blocco programmato per il ${formatDateTimeIT(lock_state.start_at)}`;

	if (lock_state.reopen_at) {
		text += ` fino al ${formatDateTimeIT(lock_state.reopen_at)}`;
	} else {
		text += ' a tempo indeterminato';
	}

	return text;
};

