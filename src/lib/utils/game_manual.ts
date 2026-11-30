import {
    MANUAL_ENTRY_NAME_SEPARATORS,
    MANUAL_ENTRY_SELECTORS,
    MANUAL_SCROLL_SPY_OFFSET_PX
} from "$config/game_manual_client";
import type { ManualSection } from "$lib/types/game_manual";
import { normalizeForSearch } from "$lib/utils/strings";

/**
 * Tells whether a manual element text describes the entry with the given (normalized) name
 */
const isEntryText = (element_text: string, normalized_name: string): boolean => {
    const text = normalizeForSearch(element_text);
    if (text === normalized_name) return true;
    return MANUAL_ENTRY_NAME_SEPARATORS.some((separator) =>
        text.startsWith(normalized_name + separator)
    );
};

/**
 * Finds the manual element describing the entry with the given name, headings first
 */
export const findManualEntry = (container: HTMLElement, name: string): HTMLElement | null => {
    const normalized_name = normalizeForSearch(name);
    if (!normalized_name) return null;

    for (const selector of MANUAL_ENTRY_SELECTORS) {
        const elements = container.querySelectorAll<HTMLElement>(selector);
        for (const element of elements) {
            if (isEntryText(element.textContent ?? "", normalized_name)) return element;
        }
    }
    return null;
};

/**
 * Returns the id of the last section whose heading has been scrolled past the top of the container
 */
export const findActiveSectionId = (
    container: HTMLElement,
    sections: ManualSection[]
): string | null => {
    const threshold = container.getBoundingClientRect().top + MANUAL_SCROLL_SPY_OFFSET_PX;
    let active_id: string | null = null;

    for (const section of sections) {
        const heading = container.querySelector<HTMLElement>(`#${CSS.escape(section.id)}`);
        if (!heading) continue;
        if (heading.getBoundingClientRect().top > threshold) break;
        active_id = section.id;
    }
    return active_id ?? sections[0]?.id ?? null;
};

/**
 * Returns the ids of the sections containing the given one, from the outermost to the closest
 */
export const getSectionAncestorIds = (sections: ManualSection[], section_id: string): string[] => {
    const stack: ManualSection[] = [];

    for (const section of sections) {
        while (stack.length > 0 && stack[stack.length - 1].level >= section.level) {
            stack.pop();
        }
        if (section.id === section_id) return stack.map((ancestor) => ancestor.id);
        stack.push(section);
    }
    return [];
};
