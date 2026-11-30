// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { RateLimiter } from '$lib/server/chat/rate_limiter';

/**
 * Tests for Rate Limiter
 * Tests sliding window rate limiting for chat messages
 */
describe('Rate Limiter', () => {
	let rate_limiter: RateLimiter;

	beforeEach(() => {
		// Create new instance for each test to avoid singleton issues
		rate_limiter = new RateLimiter();
	});

	describe('check', () => {
		it('should allow first request', () => {
			const is_allowed = rate_limiter.check(1, 100, 10, 60000);

			expect(is_allowed).toBe(true);
		});

		it('should allow requests up to max_requests', () => {
			const max_requests = 5;
			const window_ms = 60000;

			for (let i = 0; i < max_requests; i++) {
				const is_allowed = rate_limiter.check(1, 100, max_requests, window_ms);
				expect(is_allowed).toBe(true);
			}
		});

		it('should block requests after max_requests', () => {
			const max_requests = 5;
			const window_ms = 60000;

			// Make max_requests
			for (let i = 0; i < max_requests; i++) {
				rate_limiter.check(1, 100, max_requests, window_ms);
			}

			// Next request should be blocked
			const is_allowed = rate_limiter.check(1, 100, max_requests, window_ms);

			expect(is_allowed).toBe(false);
		});

		it('should allow request after window slides', () => {
			const max_requests = 3;
			const window_ms = 100; // 100ms window for faster test

			// Make max_requests
			for (let i = 0; i < max_requests; i++) {
				rate_limiter.check(1, 100, max_requests, window_ms);
			}

			// Next request blocked
			expect(rate_limiter.check(1, 100, max_requests, window_ms)).toBe(false);

			// Wait for window to slide
			return new Promise((resolve) => {
				setTimeout(() => {
					// Should be allowed now (old requests out of window)
					const is_allowed = rate_limiter.check(1, 100, max_requests, window_ms);
					expect(is_allowed).toBe(true);
					resolve(undefined);
				}, 150); // Wait longer than window
			});
		});

		it('should track different character/location pairs separately', () => {
			const max_requests = 2;
			const window_ms = 60000;

			// Character 1 in location 100
			rate_limiter.check(1, 100, max_requests, window_ms);
			rate_limiter.check(1, 100, max_requests, window_ms);

			// Character 1 in location 200 (different location)
			const is_allowed_diff_location = rate_limiter.check(1, 200, max_requests, window_ms);

			// Character 2 in location 100 (different character)
			const is_allowed_diff_character = rate_limiter.check(2, 100, max_requests, window_ms);

			expect(is_allowed_diff_location).toBe(true);
			expect(is_allowed_diff_character).toBe(true);
		});
	});

	describe('getRemaining', () => {
		it('should return max_requests for new character/location', () => {
			const max_requests = 10;
			const window_ms = 60000;

			const remaining = rate_limiter.getRemaining(1, 100, max_requests, window_ms);

			expect(remaining).toBe(max_requests);
		});

		it('should return correct remaining after requests', () => {
			const max_requests = 10;
			const window_ms = 60000;

			// Make 3 requests
			rate_limiter.check(1, 100, max_requests, window_ms);
			rate_limiter.check(1, 100, max_requests, window_ms);
			rate_limiter.check(1, 100, max_requests, window_ms);

			const remaining = rate_limiter.getRemaining(1, 100, max_requests, window_ms);

			expect(remaining).toBe(7);
		});

		it('should return 0 when rate limited', () => {
			const max_requests = 3;
			const window_ms = 60000;

			// Make max_requests
			for (let i = 0; i < max_requests; i++) {
				rate_limiter.check(1, 100, max_requests, window_ms);
			}

			const remaining = rate_limiter.getRemaining(1, 100, max_requests, window_ms);

			expect(remaining).toBe(0);
		});

		it('should update remaining after window slides', () => {
			const max_requests = 2;
			const window_ms = 100;

			// Make 2 requests
			rate_limiter.check(1, 100, max_requests, window_ms);
			rate_limiter.check(1, 100, max_requests, window_ms);

			// Should be 0 remaining
			expect(rate_limiter.getRemaining(1, 100, max_requests, window_ms)).toBe(0);

			// Wait for window to slide
			return new Promise((resolve) => {
				setTimeout(() => {
					// Should have requests available again
					const remaining = rate_limiter.getRemaining(1, 100, max_requests, window_ms);
					expect(remaining).toBeGreaterThan(0);
					resolve(undefined);
				}, 150);
			});
		});
	});

	describe('reset', () => {
		it('should reset rate limit for character/location', () => {
			const max_requests = 3;
			const window_ms = 60000;

			// Make max_requests
			for (let i = 0; i < max_requests; i++) {
				rate_limiter.check(1, 100, max_requests, window_ms);
			}

			// Should be blocked
			expect(rate_limiter.check(1, 100, max_requests, window_ms)).toBe(false);

			// Reset
			rate_limiter.reset(1, 100);

			// Should be allowed again
			const is_allowed = rate_limiter.check(1, 100, max_requests, window_ms);
			expect(is_allowed).toBe(true);
		});

		it('should not affect other character/location pairs', () => {
			const max_requests = 2;
			const window_ms = 60000;

			// Character 1 and 2 both make requests
			rate_limiter.check(1, 100, max_requests, window_ms);
			rate_limiter.check(1, 100, max_requests, window_ms);
			rate_limiter.check(2, 100, max_requests, window_ms);

			// Reset character 1
			rate_limiter.reset(1, 100);

			// Character 1 should be reset
			expect(rate_limiter.getRemaining(1, 100, max_requests, window_ms)).toBe(max_requests);

			// Character 2 should still have used 1 request
			expect(rate_limiter.getRemaining(2, 100, max_requests, window_ms)).toBe(1);
		});
	});

	describe('clear', () => {
		it('should clear all rate limit entries', () => {
			const max_requests = 5;
			const window_ms = 60000;

			// Make requests for multiple characters
			rate_limiter.check(1, 100, max_requests, window_ms);
			rate_limiter.check(2, 100, max_requests, window_ms);
			rate_limiter.check(3, 200, max_requests, window_ms);

			expect(rate_limiter.count()).toBe(3);

			rate_limiter.clear();

			expect(rate_limiter.count()).toBe(0);
		});
	});

	describe('cleanup', () => {
		it('should remove entries with no timestamps in window', () => {
			const max_requests = 3;
			const window_ms = 100;

			// Make requests
			rate_limiter.check(1, 100, max_requests, window_ms);
			rate_limiter.check(2, 100, max_requests, window_ms);

			expect(rate_limiter.count()).toBe(2);

			// Wait for timestamps to age out
			return new Promise((resolve) => {
				setTimeout(() => {
					// Cleanup with same window
					rate_limiter.cleanup(window_ms);

					// Both entries should be removed (all timestamps old)
					expect(rate_limiter.count()).toBe(0);
					resolve(undefined);
				}, 150);
			});
		});

		it('should not remove entries with recent timestamps', () => {
			const max_requests = 3;
			const window_ms = 60000; // Long window

			rate_limiter.check(1, 100, max_requests, window_ms);
			rate_limiter.check(2, 100, max_requests, window_ms);

			expect(rate_limiter.count()).toBe(2);

			// Cleanup immediately
			rate_limiter.cleanup(window_ms);

			// Entries should still be there (timestamps recent)
			expect(rate_limiter.count()).toBe(2);
		});

		it('should remove old timestamps but keep entry if some timestamps remain', () => {
			const max_requests = 5;
			const window_ms = 100;

			// Make some requests
			rate_limiter.check(1, 100, max_requests, window_ms);
			rate_limiter.check(1, 100, max_requests, window_ms);

			// Wait a bit
			return new Promise((resolve) => {
				setTimeout(() => {
					// Make another request (this one will be recent)
					rate_limiter.check(1, 100, max_requests, window_ms);

					// Cleanup
					rate_limiter.cleanup(window_ms);

					// Entry should still exist (one recent timestamp)
					expect(rate_limiter.count()).toBe(1);

					// Should have remaining requests available
					const remaining = rate_limiter.getRemaining(1, 100, max_requests, window_ms);
					expect(remaining).toBeGreaterThan(0);

					resolve(undefined);
				}, 75); // Wait 75ms (less than window, so last request will be recent)
			});
		});
	});

	describe('count', () => {
		it('should return correct count of rate limit entries', () => {
			const max_requests = 5;
			const window_ms = 60000;

			expect(rate_limiter.count()).toBe(0);

			rate_limiter.check(1, 100, max_requests, window_ms);
			expect(rate_limiter.count()).toBe(1);

			rate_limiter.check(2, 100, max_requests, window_ms);
			expect(rate_limiter.count()).toBe(2);

			rate_limiter.check(1, 200, max_requests, window_ms);
			expect(rate_limiter.count()).toBe(3);
		});
	});
});

// Note: We need to export RateLimiter class for testing
// For now, we test the singleton instance behavior
describe('Rate Limiter Singleton', () => {
	it('should be importable', async () => {
		const { rateLimiter } = await import('$lib/server/chat/rate_limiter');

		expect(rateLimiter).toBeDefined();
		expect(typeof rateLimiter.check).toBe('function');
	});
});
