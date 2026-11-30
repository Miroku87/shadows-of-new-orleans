/**
 * Event System Mixin - Reusable event system for managers
 * 
 * Provides on, off, and emit methods that can be mixed into any manager class
 */

export type EventCallback<T> = (data?: T) => void;

export interface EventSystemMixin {
  on<T>(event: string, callback: EventCallback<T>): () => void;
  off<T>(event: string, callback: EventCallback<T>): void;
  once<T>(event: string, callback: EventCallback<T>): void;
  emit<T>(event: string, data?: T): void;
}

export const createEventSystem = (): EventSystemMixin => {
  const event_listeners: Record<string, EventCallback<unknown>[]> = {};

  return {
    on: <T>(event: string, callback: EventCallback<T>): (() => void) => {
      if (!event_listeners[event]) {
        event_listeners[event] = [];
      }
      event_listeners[event].push(callback as EventCallback<unknown>);

      return () => {
        if (!event_listeners[event]) return;

        event_listeners[event] = event_listeners[event].filter(
          cb => cb !== callback
        );
      };
    },

    off: <T>(event: string, callback: EventCallback<T>): void => {
      if (!event_listeners[event]) return;

      event_listeners[event] = event_listeners[event].filter(
        cb => cb !== callback
      );
    },

    once: <T>(event: string, callback: EventCallback<T>): void => {
      const wrapped_callback = (data?: T) => {
        callback(data);
        // Remove the callback after it's been called once
        if (event_listeners[event]) {
          event_listeners[event] = event_listeners[event].filter(
            cb => cb !== wrapped_callback
          );
        }
      };

      if (!event_listeners[event]) {
        event_listeners[event] = [];
      }
      event_listeners[event].push(wrapped_callback as EventCallback<unknown>);
    },

    emit: <T>(event: string, data?: T): void => {
      if (!event_listeners[event]) return;

      event_listeners[event].forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in event listener for ${event}:`, error);
        }
      });
    }
  };
};