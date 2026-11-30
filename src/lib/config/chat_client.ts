// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

export const ACTION_FORM_LAYOUT_COMPACT: string = "compact";
export const ACTION_FORM_LAYOUT_ENLARGED: string = "enlarged";
export const ACTION_FORM_LAYOUT_SIDE_BY_SIDE_LEFT: string = "side-by-side-left";
export const ACTION_FORM_LAYOUT_SIDE_BY_SIDE_RIGHT: string = "side-by-side-right";

export const ACTION_FORM_HEIGHT: Record<string, string> = {};
ACTION_FORM_HEIGHT[ACTION_FORM_LAYOUT_COMPACT] = "20dvh";
ACTION_FORM_HEIGHT[ACTION_FORM_LAYOUT_ENLARGED] = "50dvh";
ACTION_FORM_HEIGHT[ACTION_FORM_LAYOUT_SIDE_BY_SIDE_LEFT] = "100dvh";
ACTION_FORM_HEIGHT[ACTION_FORM_LAYOUT_SIDE_BY_SIDE_RIGHT] = "100dvh";

// SSE Configuration
export const SSE_RECONNECT_DELAYS: number[] = [1000, 2000, 4000, 8000, 16000, 30000];
export const SSE_WRITING_STATUS_DEBOUNCE_MS: number = 3000;
export const AUTO_SCROLL_THRESHOLD_PX: number = 100;

// Multi-tab presence configuration
// Shows confirmation when a player tries to enter a new chat while already present in another
export const SHOW_DISCONNECT_CONFIRMATION_FOR_PLAYERS: boolean = true;

// Timeout in seconds for player disconnect confirmation modal
// If 0 or undefined, no timeout (modal stays open until user responds)
export const PLAYER_DISCONNECT_MODAL_TIMEOUT_SECONDS: number = 15;