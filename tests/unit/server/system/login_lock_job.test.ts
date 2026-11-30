import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SYSTEM_SSE_EVENT } from '$lib/types/system_sse';

// Declare mocks with vi.hoisted so they are available inside vi.mock factories
const { mock_lock_repo, mock_system_sse, mock_chat_sse } = vi.hoisted(() => ({
	mock_lock_repo: {
		getActiveLock: vi.fn(),
		getUnauthorizedSessionCharacterIds: vi.fn(),
		deleteSessionsForCharacters: vi.fn()
	},
	mock_system_sse: {
		broadcastToCharacters: vi.fn()
	},
	mock_chat_sse: {
		clearAll: vi.fn()
	}
}));

vi.mock('$lib/database/repository_factory', () => ({
	getLoginLockRepository: () => mock_lock_repo
}));

vi.mock('$lib/server/system/sse_store', () => ({
	systemSSEStore: mock_system_sse
}));

vi.mock('$lib/server/chat/sse_store', () => ({
	sseStore: mock_chat_sse
}));

import {
	checkScheduledLoginLock,
	startLoginLockJob,
	resetEnforcementTracking
} from '$lib/server/system/login_lock_job';

/**
 * Tests for the login lock background job
 * Tests scheduled lock enforcement logic
 */
describe('Login Lock Job', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		resetEnforcementTracking();
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	describe('checkScheduledLoginLock', () => {
		it('should do nothing when no active lock exists', async () => {
			mock_lock_repo.getActiveLock.mockResolvedValue(null);

			await checkScheduledLoginLock();

			expect(mock_lock_repo.getUnauthorizedSessionCharacterIds).not.toHaveBeenCalled();
			expect(mock_system_sse.broadcastToCharacters).not.toHaveBeenCalled();
		});

		it('should do nothing when lock start_at is in the future', async () => {
			const future_date = new Date();
			future_date.setHours(future_date.getHours() + 2);

			mock_lock_repo.getActiveLock.mockResolvedValue({
				is_active: true,
				allow_masters: false,
				allowed_character_ids: [],
				start_at: future_date,
				reopen_at: null,
				locked_by: 1,
				created_at: new Date()
			});

			await checkScheduledLoginLock();

			expect(mock_lock_repo.getUnauthorizedSessionCharacterIds).not.toHaveBeenCalled();
		});

		it('should enforce lock when start_at has passed', async () => {
			const past_date = new Date();
			past_date.setMinutes(past_date.getMinutes() - 5);

			const lock = {
				is_active: true,
				allow_masters: false,
				allowed_character_ids: [],
				start_at: past_date,
				reopen_at: null,
				locked_by: 1,
				created_at: new Date()
			};

			mock_lock_repo.getActiveLock.mockResolvedValue(lock);
			mock_lock_repo.getUnauthorizedSessionCharacterIds.mockResolvedValue([10, 20, 30]);
			mock_lock_repo.deleteSessionsForCharacters.mockResolvedValue(undefined);
			mock_system_sse.broadcastToCharacters.mockResolvedValue(undefined);

			await checkScheduledLoginLock();

			expect(mock_lock_repo.getUnauthorizedSessionCharacterIds).toHaveBeenCalledWith(lock);
			expect(mock_system_sse.broadcastToCharacters).toHaveBeenCalledWith(
				[10, 20, 30],
				SYSTEM_SSE_EVENT.FORCE_REFRESH,
				{}
			);
			expect(mock_lock_repo.deleteSessionsForCharacters).toHaveBeenCalledWith([10, 20, 30]);
			expect(mock_chat_sse.clearAll).toHaveBeenCalled();
		});

		it('should not broadcast or delete sessions when no unauthorized users exist', async () => {
			const past_date = new Date();
			past_date.setMinutes(past_date.getMinutes() - 5);

			const lock = {
				is_active: true,
				allow_masters: true,
				allowed_character_ids: [5],
				start_at: past_date,
				reopen_at: null,
				locked_by: 1,
				created_at: new Date()
			};

			mock_lock_repo.getActiveLock.mockResolvedValue(lock);
			mock_lock_repo.getUnauthorizedSessionCharacterIds.mockResolvedValue([]);

			await checkScheduledLoginLock();

			expect(mock_system_sse.broadcastToCharacters).not.toHaveBeenCalled();
			expect(mock_lock_repo.deleteSessionsForCharacters).not.toHaveBeenCalled();
			expect(mock_chat_sse.clearAll).not.toHaveBeenCalled();
		});

		it('should not enforce the same lock twice (fingerprint dedup)', async () => {
			const past_date = new Date();
			past_date.setMinutes(past_date.getMinutes() - 5);
			const created_at = new Date('2026-01-01T00:00:00Z');

			const lock = {
				is_active: true,
				allow_masters: false,
				allowed_character_ids: [],
				start_at: past_date,
				reopen_at: null,
				locked_by: 1,
				created_at
			};

			mock_lock_repo.getActiveLock.mockResolvedValue(lock);
			mock_lock_repo.getUnauthorizedSessionCharacterIds.mockResolvedValue([10]);
			mock_lock_repo.deleteSessionsForCharacters.mockResolvedValue(undefined);
			mock_system_sse.broadcastToCharacters.mockResolvedValue(undefined);

			// First call should enforce
			await checkScheduledLoginLock();
			expect(mock_system_sse.broadcastToCharacters).toHaveBeenCalledTimes(1);

			vi.clearAllMocks();
			mock_lock_repo.getActiveLock.mockResolvedValue(lock);

			// Second call with same lock should be skipped
			await checkScheduledLoginLock();
			expect(mock_lock_repo.getUnauthorizedSessionCharacterIds).not.toHaveBeenCalled();
		});

		it('should enforce a different lock after previous one was enforced', async () => {
			const past_date = new Date();
			past_date.setMinutes(past_date.getMinutes() - 5);

			const lock1 = {
				is_active: true,
				allow_masters: false,
				allowed_character_ids: [],
				start_at: past_date,
				reopen_at: null,
				locked_by: 1,
				created_at: new Date('2026-01-01T00:00:00Z')
			};

			mock_lock_repo.getActiveLock.mockResolvedValue(lock1);
			mock_lock_repo.getUnauthorizedSessionCharacterIds.mockResolvedValue([10]);
			mock_lock_repo.deleteSessionsForCharacters.mockResolvedValue(undefined);
			mock_system_sse.broadcastToCharacters.mockResolvedValue(undefined);

			await checkScheduledLoginLock();
			expect(mock_system_sse.broadcastToCharacters).toHaveBeenCalledTimes(1);

			vi.clearAllMocks();

			// Different lock (different locked_by or created_at)
			const lock2 = {
				is_active: true,
				allow_masters: false,
				allowed_character_ids: [],
				start_at: past_date,
				reopen_at: null,
				locked_by: 2, // different admin
				created_at: new Date('2026-02-01T00:00:00Z')
			};

			mock_lock_repo.getActiveLock.mockResolvedValue(lock2);
			mock_lock_repo.getUnauthorizedSessionCharacterIds.mockResolvedValue([20]);
			mock_lock_repo.deleteSessionsForCharacters.mockResolvedValue(undefined);
			mock_system_sse.broadcastToCharacters.mockResolvedValue(undefined);

			await checkScheduledLoginLock();
			expect(mock_system_sse.broadcastToCharacters).toHaveBeenCalledTimes(1);
		});

		it('should reset enforcement tracking when no active lock exists', async () => {
			const past_date = new Date();
			past_date.setMinutes(past_date.getMinutes() - 5);

			const lock = {
				is_active: true,
				allow_masters: false,
				allowed_character_ids: [],
				start_at: past_date,
				reopen_at: null,
				locked_by: 1,
				created_at: new Date('2026-01-01T00:00:00Z')
			};

			mock_lock_repo.getActiveLock.mockResolvedValue(lock);
			mock_lock_repo.getUnauthorizedSessionCharacterIds.mockResolvedValue([10]);
			mock_lock_repo.deleteSessionsForCharacters.mockResolvedValue(undefined);
			mock_system_sse.broadcastToCharacters.mockResolvedValue(undefined);

			// Enforce lock
			await checkScheduledLoginLock();

			vi.clearAllMocks();

			// Lock removed
			mock_lock_repo.getActiveLock.mockResolvedValue(null);
			await checkScheduledLoginLock();

			vi.clearAllMocks();

			// Same lock re-activated should be enforced again
			mock_lock_repo.getActiveLock.mockResolvedValue(lock);
			mock_lock_repo.getUnauthorizedSessionCharacterIds.mockResolvedValue([10]);
			mock_lock_repo.deleteSessionsForCharacters.mockResolvedValue(undefined);
			mock_system_sse.broadcastToCharacters.mockResolvedValue(undefined);

			await checkScheduledLoginLock();
			expect(mock_system_sse.broadcastToCharacters).toHaveBeenCalledTimes(1);
		});

		it('should catch and log errors without crashing', async () => {
			const console_spy = vi.spyOn(console, 'error').mockImplementation(() => {});
			mock_lock_repo.getActiveLock.mockRejectedValue(new Error('DB error'));

			await expect(checkScheduledLoginLock()).resolves.toBeUndefined();

			expect(console_spy.mock.calls.length).toBeGreaterThan(0);
			console_spy.mockRestore();
		});
	});

	describe('startLoginLockJob', () => {
		it('should return a timer interval', () => {
			vi.useFakeTimers();

			// Mock to prevent actual execution
			mock_lock_repo.getActiveLock.mockResolvedValue(null);

			const interval = startLoginLockJob();

			expect(interval).toBeDefined();

			clearInterval(interval);
			vi.useRealTimers();
		});

		it('should run checkScheduledLoginLock immediately on startup', async () => {
			vi.useFakeTimers();

			mock_lock_repo.getActiveLock.mockResolvedValue(null);

			const interval = startLoginLockJob();

			// getActiveLock is called by checkScheduledLoginLock on immediate run
			expect(mock_lock_repo.getActiveLock).toHaveBeenCalled();

			clearInterval(interval);
			vi.useRealTimers();
		});
	});
});
