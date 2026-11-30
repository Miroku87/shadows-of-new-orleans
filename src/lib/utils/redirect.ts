import { modalsManager } from "$lib/managers/modals_manager.svelte";
import {
	REDIRECT_PARAM,
	REDIRECT_CHARACTER_ID_PARAM,
	REDIRECT_TARGET_CHARACTER_SHEET
} from "$config/routes";
import type { RedirectTarget } from "$lib/types/view";

interface RedirectIntent {
	target: RedirectTarget;
	params: Record<string, string>;
}

/**
 * Parse redirect intent from URL search params, returns null if no valid redirect found
 */
export const parseRedirectIntent = (search_params: URLSearchParams): RedirectIntent | null => {
	const target = search_params.get(REDIRECT_PARAM);
	if (!target) return null;

	if (target === REDIRECT_TARGET_CHARACTER_SHEET) {
		const character_id = search_params.get(REDIRECT_CHARACTER_ID_PARAM);
		if (!character_id) return null;

		return {
			target: REDIRECT_TARGET_CHARACTER_SHEET,
			params: { character_id }
		};
	}

	return null;
};

/**
 * Execute a redirect intent by opening the appropriate modal
 */
export const executeRedirectIntent = (intent: RedirectIntent): void => {
	if (intent.target === REDIRECT_TARGET_CHARACTER_SHEET) {
		const character_id = parseInt(intent.params.character_id, 10);
		if (isNaN(character_id)) return;

		modalsManager.openModal("character_sheet", "xl", { character_id }).catch(() => {
			// Modal was closed/rejected, nothing to handle
		});
		return;
	}
};

/**
 * Remove redirect-related query params from the URL without triggering navigation
 */
export const cleanRedirectParams = (url: URL): string => {
	const clean_url = new URL(url);
	clean_url.searchParams.delete(REDIRECT_PARAM);
	clean_url.searchParams.delete(REDIRECT_CHARACTER_ID_PARAM);
	return clean_url.pathname + clean_url.search;
};
