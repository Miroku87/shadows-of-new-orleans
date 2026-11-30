
export type MainContentElement = "map" | "board";

export type ModalElement = "character_sheet"
	| "characters_list"
	| "board"
	| "settings"
	| "confirmation"
	| "select_ability"
	| "select_characters"
	| "select_items"
	| "fullimage"
	| "chat_room_location_info"
	| "chat_room_sidebar_form"
	| "private_messages"
	| "report_message"
	| "text_input"
	| "forgot_password"
	| "weather_override"
	| "abilities_manager"
	| "rules"
	| "admin_tools"
	| "admin_force_logout"
	| "admin_login_lock"
	| "admin_wild_magic"
	| "edit_board_message"
	| "download_chat"
	| "game_manual";

export type ModalSize = "sm" | "md" | "lg" | "xl";

export type RedirectTarget = "character_sheet";

/**
 * Context object passed to modal components to allow them to return data
 */
export interface ModalContext<T = unknown> {
	/**
	 * Resolve the modal promise with data and close the modal
	 */
	resolve: (data: T) => void;
	/**
	 * Reject the modal promise and close the modal
	 */
	reject: () => void;
}