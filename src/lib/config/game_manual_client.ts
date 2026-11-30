// Headings are searched first: race abilities have their own heading, while
// common and birth abilities only open a paragraph or a list item.
export const MANUAL_ENTRY_SELECTORS: string[] = ["h1, h2, h3, h4, h5, h6", "p, li"];

// What may follow an ability name in the manual, e.g. "Atletica (Destrezza)" or "Rigenerazione: ..."
export const MANUAL_ENTRY_NAME_SEPARATORS: string[] = [" (", ":", " -"];

export const MANUAL_HIGHLIGHT_CLASS = "manual-highlight";

// A section becomes active once its heading is within this distance from the top of the content
export const MANUAL_SCROLL_SPY_OFFSET_PX = 32;
