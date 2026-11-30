/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { systemSSEManager } from '$lib/managers/system_sse_manager.svelte';

/**
 * Tests for System SSE Manager
 * Tests SSE connection management, event handling, and reconnection logic
 */
describe('SystemSSEManager', () => {
	let mock_event_source: {
		addEventListener: ReturnType<typeof vi.fn>;
		removeEventListener: ReturnType<typeof vi.fn>;
		close: ReturnType<typeof vi.fn>;
		readyState: number;
		onerror: ((event: Event) => void) | null;
	};

	let original_event_source: typeof EventSource;

	beforeEach(() => {
		original_event_source = global.EventSource;

		mock_event_source = {
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			close: vi.fn(),
			readyState: 1, // OPEN
			onerror: null
		};

		global.EventSource = vi.fn(() => mock_event_source) as unknown as typeof EventSource;

		systemSSEManager.disconnectSSE();
	});

	afterEach(() => {
		global.EventSource = original_event_source;
		systemSSEManager.disconnectSSE();
		vi.clearAllTimers();
		vi.useRealTimers();
	});

	describe('Connection Management', () => {
		it('should create EventSource with correct URL when connecting', () => {
			systemSSEManager.connectSSE();

			expect(global.EventSource).toHaveBeenCalledWith('/api/system/stream');
		});

		it('should register event listeners for connected and force_refresh', () => {
			systemSSEManager.connectSSE();

			expect(mock_event_source.addEventListener).toHaveBeenCalledWith(
				'connected',
				expect.any(Function)
			);
			expect(mock_event_source.addEventListener).toHaveBeenCalledWith(
				'force_refresh',
				expect.any(Function)
			);
		});

		it('should set onerror handler', () => {
			systemSSEManager.connectSSE();

			expect(mock_event_source.onerror).toBeTypeOf('function');
		});

		it('should close EventSource when disconnecting', () => {
			systemSSEManager.connectSSE();
			systemSSEManager.disconnectSSE();

			expect(mock_event_source.close).toHaveBeenCalled();
		});

		it('should not create multiple connections if already connected', () => {
			systemSSEManager.connectSSE();
			systemSSEManager.connectSSE();

			expect(global.EventSource).toHaveBeenCalledTimes(1);
		});

		it('should report not connected before connecting', () => {
			expect(systemSSEManager.is_connected).toBe(false);
		});
	});

	describe('Event Handling', () => {
		it('should set connected state on connected event', () => {
			systemSSEManager.connectSSE();

			const connected_listener = mock_event_source.addEventListener.mock.calls.find(
				(call) => call[0] === 'connected'
			)?.[1];

			if (connected_listener) {
				connected_listener(new MessageEvent('connected'));
			}

			expect(systemSSEManager.is_connected).toBe(true);
		});

		it('should call window.location.reload on force_refresh event', () => {
			const reload_mock = vi.fn();
			Object.defineProperty(window, 'location', {
				value: { reload: reload_mock },
				writable: true,
				configurable: true
			});

			systemSSEManager.connectSSE();

			const force_refresh_listener = mock_event_source.addEventListener.mock.calls.find(
				(call) => call[0] === 'force_refresh'
			)?.[1];

			if (force_refresh_listener) {
				force_refresh_listener(new MessageEvent('force_refresh'));
			}

			expect(reload_mock).toHaveBeenCalled();
		});
	});

	describe('Reconnection Logic', () => {
		it('should handle connection error without crashing', () => {
			systemSSEManager.connectSSE();

			expect(() => {
				if (mock_event_source.onerror) {
					mock_event_source.onerror(new Event('error'));
				}
			}).not.toThrow();
		});

		it('should attempt reconnection after error with delay', () => {
			vi.useFakeTimers();

			systemSSEManager.connectSSE();
			expect(global.EventSource).toHaveBeenCalledTimes(1);

			// Trigger error
			if (mock_event_source.onerror) {
				mock_event_source.onerror(new Event('error'));
			}

			// Reset the mock to track the new EventSource creation
			const es_mock = global.EventSource as unknown as ReturnType<typeof vi.fn>;
			es_mock.mockClear();

			// Create a fresh mock for the reconnection
			const new_mock = {
				addEventListener: vi.fn(),
				removeEventListener: vi.fn(),
				close: vi.fn(),
				readyState: 1,
				onerror: null
			};
			es_mock.mockReturnValue(new_mock);

			// Advance past reconnect delay (5000ms)
			vi.advanceTimersByTime(5000);

			expect(global.EventSource).toHaveBeenCalledTimes(1);

			vi.useRealTimers();
		});

		it('should set connected to false on error', () => {
			systemSSEManager.connectSSE();

			// Simulate connected event first
			const connected_listener = mock_event_source.addEventListener.mock.calls.find(
				(call) => call[0] === 'connected'
			)?.[1];

			if (connected_listener) {
				connected_listener(new MessageEvent('connected'));
			}

			expect(systemSSEManager.is_connected).toBe(true);

			// Trigger error
			if (mock_event_source.onerror) {
				mock_event_source.onerror(new Event('error'));
			}

			expect(systemSSEManager.is_connected).toBe(false);
		});
	});

	describe('Disconnect', () => {
		it('should not throw when disconnecting without a connection', () => {
			expect(() => systemSSEManager.disconnectSSE()).not.toThrow();
		});

		it('should reset connected state on disconnect', () => {
			systemSSEManager.connectSSE();

			const connected_listener = mock_event_source.addEventListener.mock.calls.find(
				(call) => call[0] === 'connected'
			)?.[1];

			if (connected_listener) {
				connected_listener(new MessageEvent('connected'));
			}

			systemSSEManager.disconnectSSE();

			expect(systemSSEManager.is_connected).toBe(false);
		});
	});
});
