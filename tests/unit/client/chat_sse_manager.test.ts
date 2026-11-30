/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { chatSSEManager } from '$lib/components/chat/chat_sse_manager.svelte';
import { SSE_EVENT } from '$lib/types/sse';

/**
 * Unit tests for Chat SSE Manager
 * Tests SSE connection management, event handling, and reconnection logic
 */
describe('ChatSSEManager', () => {
	const TEST_LOCATION_ID = 1;
	const TEST_CHARACTER_ID = 100;

	// Mock EventSource
	let mock_event_source: {
		addEventListener: ReturnType<typeof vi.fn>;
		removeEventListener: ReturnType<typeof vi.fn>;
		close: ReturnType<typeof vi.fn>;
		readyState: number;
		onerror: ((event: Event) => void) | null;
	};

	let original_event_source: typeof EventSource;

	beforeEach(() => {
		// Save original EventSource
		original_event_source = global.EventSource;

		// Create mock EventSource
		mock_event_source = {
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			close: vi.fn(),
			readyState: 1, // OPEN
			onerror: null
		};

		// Mock EventSource constructor
		global.EventSource = vi.fn(() => mock_event_source) as unknown as typeof EventSource;

		// Reset manager state
		chatSSEManager.disconnect();
	});

	afterEach(() => {
		// Restore original EventSource
		global.EventSource = original_event_source;

		// Disconnect and cleanup
		chatSSEManager.disconnect();
		vi.clearAllTimers();
		vi.useRealTimers();
	});

	describe('Connection Management', () => {
		it('should create EventSource with correct URL including character_id when connecting', () => {
			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);

			expect(global.EventSource).toHaveBeenCalledWith(
				`/api/chat/${TEST_LOCATION_ID}/stream?character_id=${TEST_CHARACTER_ID}&participate=true`,
				expect.any(Object)
			);
		});

		it('should register event listeners for all SSE event types', () => {
			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);

			// Check that addEventListener was called for each event type
			expect(mock_event_source.addEventListener).toHaveBeenCalledWith(
				SSE_EVENT.CONNECTED,
				expect.any(Function)
			);
			expect(mock_event_source.addEventListener).toHaveBeenCalledWith(
				SSE_EVENT.KEEP_ALIVE,
				expect.any(Function)
			);
			expect(mock_event_source.addEventListener).toHaveBeenCalledWith(
				SSE_EVENT.NEW_MESSAGE,
				expect.any(Function)
			);
			expect(mock_event_source.addEventListener).toHaveBeenCalledWith(
				SSE_EVENT.MESSAGE_DELETED,
				expect.any(Function)
			);
			expect(mock_event_source.addEventListener).toHaveBeenCalledWith(
				SSE_EVENT.DICE_ROLL_CANCELED,
				expect.any(Function)
			);
			expect(mock_event_source.addEventListener).toHaveBeenCalledWith(
				SSE_EVENT.CHARACTER_JOINED,
				expect.any(Function)
			);
			expect(mock_event_source.addEventListener).toHaveBeenCalledWith(
				SSE_EVENT.CHARACTER_LEFT,
				expect.any(Function)
			);
			expect(mock_event_source.addEventListener).toHaveBeenCalledWith(
				SSE_EVENT.CHARACTER_WRITING,
				expect.any(Function)
			);
			expect(mock_event_source.addEventListener).toHaveBeenCalledWith(
				SSE_EVENT.CHARACTER_ACTIVITY_CHANGED,
				expect.any(Function)
			);
		});

		it('should close EventSource when disconnecting', () => {
			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);
			chatSSEManager.disconnect();

			expect(mock_event_source.close).toHaveBeenCalled();
		});

		it('should not create multiple connections if already connected', () => {
			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);
			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);

			// EventSource should be created only once
			expect(global.EventSource).toHaveBeenCalledTimes(1);
		});
	});

	describe('Event System', () => {
		it('should invoke registered callback for new_message event', () => {
			const callback = vi.fn();
			chatSSEManager.on(SSE_EVENT.NEW_MESSAGE, callback);

			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);

			// Get the event listener that was registered for new_message
			const new_message_listener = mock_event_source.addEventListener.mock.calls.find(
				(call) => call[0] === SSE_EVENT.NEW_MESSAGE
			)?.[1];

			// Simulate SSE event
			const mock_event = new MessageEvent('message', {
				data: JSON.stringify({ message: { id: 1, content: 'Test' } })
			});

			if (new_message_listener) {
				new_message_listener(mock_event);
			}

			expect(callback).toHaveBeenCalledWith({ message: { id: 1, content: 'Test' } });
		});

		it('should invoke registered callback for message_deleted event', () => {
			const callback = vi.fn();
			chatSSEManager.on(SSE_EVENT.MESSAGE_DELETED, callback);

			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);

			const listener = mock_event_source.addEventListener.mock.calls.find(
				(call) => call[0] === SSE_EVENT.MESSAGE_DELETED
			)?.[1];

			const mock_event = new MessageEvent('message', {
				data: JSON.stringify({ message_id: 123 })
			});

			if (listener) {
				listener(mock_event);
			}

			expect(callback).toHaveBeenCalledWith({ message_id: 123 });
		});

		it('should invoke registered callback for dice_roll_canceled event', () => {
			const callback = vi.fn();
			chatSSEManager.on(SSE_EVENT.DICE_ROLL_CANCELED, callback);

			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);

			const listener = mock_event_source.addEventListener.mock.calls.find(
				(call) => call[0] === SSE_EVENT.DICE_ROLL_CANCELED
			)?.[1];

			const mock_event = new MessageEvent('message', {
				data: JSON.stringify({ dice_roll_id: 456 })
			});

			if (listener) {
				listener(mock_event);
			}

			expect(callback).toHaveBeenCalledWith({ dice_roll_id: 456 });
		});

		it('should invoke registered callback for character_joined event', () => {
			const callback = vi.fn();
			chatSSEManager.on(SSE_EVENT.CHARACTER_JOINED, callback);

			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);

			const listener = mock_event_source.addEventListener.mock.calls.find(
				(call) => call[0] === SSE_EVENT.CHARACTER_JOINED
			)?.[1];

			const mock_event = new MessageEvent('message', {
				data: JSON.stringify({ character: { id: 2, name: 'Bob' } })
			});

			if (listener) {
				listener(mock_event);
			}

			expect(callback).toHaveBeenCalledWith({ character: { id: 2, name: 'Bob' } });
		});

		it('should invoke registered callback for character_left event', () => {
			const callback = vi.fn();
			chatSSEManager.on(SSE_EVENT.CHARACTER_LEFT, callback);

			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);

			const listener = mock_event_source.addEventListener.mock.calls.find(
				(call) => call[0] === SSE_EVENT.CHARACTER_LEFT
			)?.[1];

			const mock_event = new MessageEvent('message', {
				data: JSON.stringify({ character_id: 3 })
			});

			if (listener) {
				listener(mock_event);
			}

			expect(callback).toHaveBeenCalledWith({ character_id: 3 });
		});

		it('should invoke registered callback for character_writing event', () => {
			const callback = vi.fn();
			chatSSEManager.on(SSE_EVENT.CHARACTER_WRITING, callback);

			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);

			const listener = mock_event_source.addEventListener.mock.calls.find(
				(call) => call[0] === SSE_EVENT.CHARACTER_WRITING
			)?.[1];

			const mock_event = new MessageEvent('message', {
				data: JSON.stringify({ character_id: 4, is_writing: true })
			});

			if (listener) {
				listener(mock_event);
			}

			expect(callback).toHaveBeenCalledWith({ character_id: 4, is_writing: true });
		});

		it('should invoke registered callback for character_activity_changed event', () => {
			const callback = vi.fn();
			chatSSEManager.on(SSE_EVENT.CHARACTER_ACTIVITY_CHANGED, callback);

			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);

			const listener = mock_event_source.addEventListener.mock.calls.find(
				(call) => call[0] === SSE_EVENT.CHARACTER_ACTIVITY_CHANGED
			)?.[1];

			const mock_event = new MessageEvent('message', {
				data: JSON.stringify({ character_id: 5, status: 'idle' })
			});

			if (listener) {
				listener(mock_event);
			}

			expect(callback).toHaveBeenCalledWith({ character_id: 5, status: 'idle' });
		});
	});

	describe('Reconnection Logic', () => {
		it('should handle connection error without crashing', () => {
			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);

			// Simulate connection error - should not throw
			expect(() => {
				if (mock_event_source.onerror) {
					mock_event_source.onerror(new Event('error'));
				}
			}).not.toThrow();
		});

		it('should call open event listener on successful connection', () => {
			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);

			// Simulate successful connection (open event)
			const open_listener = mock_event_source.addEventListener.mock.calls.find(
				(call) => call[0] === 'open'
			)?.[1];

			expect(open_listener).toBeDefined();

			// Should not throw when called
			if (open_listener) {
				expect(() => open_listener(new Event('open'))).not.toThrow();
			}
		});

		it('should not reconnect if manually disconnected', () => {
			vi.useFakeTimers();

			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);

			// Disconnect manually
			chatSSEManager.disconnect();

			// Trigger error after disconnect
			if (mock_event_source.onerror) {
				mock_event_source.onerror(new Event('error'));
			}

			// Wait for potential reconnect
			vi.advanceTimersByTime(5000);

			// Should not have attempted to reconnect
			expect(global.EventSource).toHaveBeenCalledTimes(1);

			vi.useRealTimers();
		});
	});

	describe('Error Handling', () => {
		it('should handle malformed JSON in event data gracefully', () => {
			const callback = vi.fn();
			chatSSEManager.on(SSE_EVENT.NEW_MESSAGE, callback);

			chatSSEManager.connect(TEST_LOCATION_ID, TEST_CHARACTER_ID);

			const listener = mock_event_source.addEventListener.mock.calls.find(
				(call) => call[0] === SSE_EVENT.NEW_MESSAGE
			)?.[1];

			// Send malformed JSON
			const mock_event = new MessageEvent('message', {
				data: 'invalid json {'
			});

			if (listener) {
				// Should handle error gracefully without throwing
				listener(mock_event);
			}

			// Callback should not be called with invalid data
			expect(callback).not.toHaveBeenCalled();
		});
	});
});
