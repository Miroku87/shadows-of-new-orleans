import { getGameManualConfig } from '$config/game_manual';
import type { GameManualData, ManualSection } from '$lib/types/game_manual';

interface CacheEntry {
    data: GameManualData;
    expires_at: number;
}

/** Text-formatting CSS properties we want to inline from Google Docs classes */
const TEXT_FORMATTING_PROPS = ['color', 'font-weight', 'font-style', 'text-decoration'] as const;

let cache: CacheEntry | null = null;

/**
 * Parse the Google Docs <style> block and return a map of class name -> inline style string.
 * Only extracts text-formatting properties (color, font-weight, font-style, text-decoration).
 */
const extractClassStyles = (raw: string): Map<string, string> => {
    const class_styles: Map<string, string> = new Map();

    // Collect all <style> blocks (Google Docs emits multiple)
    const all_style_matches = [...raw.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)];
    if (all_style_matches.length === 0) return class_styles;

    const css = all_style_matches.map(m => m[1]).join('\n');

    // Match rules like .c7{...} or .c7 {...} — Google Docs uses single-letter class prefixes
    const rule_regex = /\.(c\w+)\s*\{([^}]*)\}/g;
    let rule_match: RegExpExecArray | null;

    while ((rule_match = rule_regex.exec(css)) !== null) {
        const class_name = rule_match[1];
        const declarations = rule_match[2];

        const relevant_props: string[] = [];

        for (const prop of TEXT_FORMATTING_PROPS) {
            const prop_regex = new RegExp(`${prop}\\s*:\\s*([^;]+)`, 'i');
            const prop_match = prop_regex.exec(declarations);
            if (prop_match) {
                relevant_props.push(`${prop}:${prop_match[1].trim()}`);
            }
        }

        if (relevant_props.length > 0) {
            class_styles.set(class_name, relevant_props.join(';'));
        }
    }

    return class_styles;
};

/**
 * Apply extracted class styles as inline styles on each element.
 * Multiple classes on the same element are merged; later classes override earlier ones.
 * Existing inline styles are preserved.
 */
const inlineClassStyles = (html: string, class_styles: Map<string, string>): string => {
    return html.replace(/<([a-z][a-z0-9]*)([^>]*)>/gi, (match, tag, attrs) => {
        const class_match = /\bclass="([^"]*)"/i.exec(attrs);
        if (!class_match) return match;

        const class_names = class_match[1].split(/\s+/).filter(Boolean);
        const merged: Map<string, string> = new Map();

        for (const cls of class_names) {
            const style_str = class_styles.get(cls);
            if (!style_str) continue;
            for (const decl of style_str.split(';')) {
                const colon = decl.indexOf(':');
                if (colon === -1) continue;
                merged.set(decl.substring(0, colon).trim(), decl.substring(colon + 1).trim());
            }
        }

        if (merged.size === 0) return match;

        // Preserve any existing inline style (rare in Google Docs but possible)
        const existing_style_match = /\bstyle="([^"]*)"/i.exec(attrs);
        if (existing_style_match) {
            for (const decl of existing_style_match[1].split(';')) {
                const colon = decl.indexOf(':');
                if (colon === -1) continue;
                const key = decl.substring(0, colon).trim();
                if (key) merged.set(key, decl.substring(colon + 1).trim());
            }
        }

        const inline_style = Array.from(merged.entries())
            .map(([k, v]) => `${k}:${v}`)
            .join(';');

        // Replace or insert style attribute, remove class attribute
        let new_attrs = attrs
            .replace(/\bclass="[^"]*"/i, '')
            .replace(/\bstyle="[^"]*"/i, '')
            .trim();

        return `<${tag}${new_attrs ? ' ' + new_attrs : ''} style="${inline_style}">`;
    });
};

/**
 * Extract sections from heading elements in the Google Docs HTML.
 * Assigns IDs to headings for anchor navigation.
 */
const parseSections = (html: string): { sections: ManualSection[]; html: string } => {
    const sections: ManualSection[] = [];
    const seen_ids: Map<string, number> = new Map();
    const heading_regex = /<h([1-3])([^>]*)>([\s\S]*?)<\/h[1-3]>/gi;

    const processed_html = html.replace(heading_regex, (match, level_str, attrs, inner) => {
        const level = parseInt(level_str);
        const title = inner.replace(/<[^>]+>/g, '').trim();

        if (!title) return match;

        const base_id = title
            .toLowerCase()
            .replace(/\s+/g, '-')
            .replace(/[^a-z0-9\-àèéìòù]/g, '')
            .substring(0, 60);

        // Make ID unique by appending a counter if already seen
        const count = seen_ids.get(base_id) ?? 0;
        seen_ids.set(base_id, count + 1);
        const id = count === 0 ? base_id : `${base_id}-${count}`;

        sections.push({ id, title, level });

        return `<h${level}${attrs} id="${id}">${inner}</h${level}>`;
    });

    return { sections, html: processed_html };
};

/**
 * Remove a top-level div with a given id, including all nested content.
 * Uses a bracket counter to handle nested divs correctly.
 */
const removeTopLevelDiv = (html: string, id: string): string => {
    const start_tag_regex = new RegExp(`<div[^>]*id="${id}"[^>]*>`, 'i');
    const match = start_tag_regex.exec(html);
    if (!match) return html;

    let depth = 1;
    let i = match.index + match[0].length;

    while (i < html.length && depth > 0) {
        if (html[i] === '<') {
            if (html.substring(i, i + 2) === '</') {
                const close = html.indexOf('>', i);
                if (close !== -1 && html.substring(i, close + 1).toLowerCase().includes('div')) {
                    depth--;
                    if (depth === 0) {
                        return html.substring(0, match.index) + html.substring(close + 1);
                    }
                    i = close + 1;
                    continue;
                }
            } else {
                const open_end = html.indexOf('>', i);
                if (open_end !== -1) {
                    const tag = html.substring(i, open_end + 1).toLowerCase();
                    if (tag.startsWith('<div') && !tag.endsWith('/>')) depth++;
                    i = open_end + 1;
                    continue;
                }
            }
        }
        i++;
    }

    return html;
};

/**
 * Remove all <p> elements that are part of the Google Docs TOC.
 * TOC entries are identified by containing only links with href starting with "#h.".
 */
const removeToc = (html: string): string => {
    // Remove <p> blocks whose only link hrefs start with "#h." (Google internal anchors)
    return html.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (match, inner) => {
        const text_without_tags = inner.replace(/<[^>]+>/g, '').trim();
        const has_toc_link = /<a[^>]+href="#h\.[^"]*"[^>]*>/i.test(inner);
        // Keep the paragraph if it has no TOC link or has substantial non-link text
        if (!has_toc_link) return match;
        // If it only contains a TOC link (and maybe whitespace/numbers), remove it
        const text_no_numbers = text_without_tags.replace(/[\d\s]+/g, '');
        return text_no_numbers.length < 5 ? '' : match;
    });
};

/**
 * Remove Google Docs boilerplate and convert class-based styles to inline styles.
 * Steps:
 *   1. Extract body content
 *   2. Remove banner/title-banner divs
 *   3. Parse <style> block to build class->formatting map
 *   4. Inline text-formatting properties (color, font-weight, font-style, text-decoration)
 *   5. Remove <style> and <script> blocks
 *   6. Strip font-family, font-size from any remaining inline styles
 *   7. Strip class and id attributes (now redundant)
 *   8. Strip structural noise (<hr>, empty <p>)
 */
const cleanGoogleHtml = (raw: string): string => {
    // Extract only the body content
    const body_match = raw.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    let html = body_match ? body_match[1] : raw;

    // Remove the entire banners block (nested divs: publish banner, title bar, interval notice)
    html = removeTopLevelDiv(html, 'banners');

    // Extract and re-inject the document title as h1 before removing the title-banner div
    const title_match = /<div[^>]*id="title"[^>]*>([\s\S]*?)<\/div>/i.exec(html);
    const title_h1 = title_match ? `<h1>${title_match[1]}</h1>` : '';
    html = removeTopLevelDiv(html, 'title-banner');

    // Build class->formatting map from all <style> blocks in the full raw HTML
    const class_styles = extractClassStyles(raw);

    // Inline text-formatting properties before discarding class attributes
    html = inlineClassStyles(html, class_styles);

    return (title_h1 + html)
        // Remove all script tags (Google injects scripts that load share-modal.js and other bundles)
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
        // Remove inline style blocks
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
        // Remove Google Docs title paragraphs before stripping class attributes
        .replace(/<p[^>]*\bclass="[^"]*\btitle\b[^"]*"[^>]*>[\s\S]*?<\/p>/gi, '')
        // Strip layout/typography properties we want the site theme to control
        .replace(/font-family:[^;"]+(;)?/gi, '')
        .replace(/font-size:[^;"]+(;)?/gi, '')
        // Replace Google Docs default black with white for dark-theme compatibility
        .replace(/color:#000000/gi, 'color:#ffffff')
        // Remove now-empty or whitespace-only style attributes
        .replace(/\sstyle="\s*"/gi, '')
        // Remove remaining class and id attributes (formatting already inlined)
        .replace(/\sclass="[^"]*"/gi, '')
        .replace(/\sid="[^"]*"/gi, '')
        // Remove <hr> separators
        .replace(/<hr[^>]*>/gi, '')
        // Remove empty paragraphs
        .replace(/<p[^>]*>\s*<\/p>/gi, '')
        .trim();
};

/**
 * Fetch and process the game manual from Google Docs.
 * Returns parsed sections and cleaned HTML.
 */
const fetchManual = async (): Promise<GameManualData> => {
    const config = getGameManualConfig();

    if (!config.url) {
        throw new Error('GAME_MANUAL_URL is not configured');
    }

    const response = await fetch(config.url);

    if (!response.ok) {
        throw new Error(`Failed to fetch game manual: ${response.status} ${response.statusText}`);
    }

    const raw_html = await response.text();
    const cleaned_html = cleanGoogleHtml(raw_html);
    const without_toc = removeToc(cleaned_html);
    const { sections, html } = parseSections(without_toc);

    return {
        sections,
        html,
        fetched_at: new Date().toISOString()
    };
};

/**
 * Get the game manual data, using cache when available.
 * Fetches fresh data if cache is expired or missing.
 */
export const getManual = async (): Promise<GameManualData> => {
    const now = Date.now();

    if (cache && cache.expires_at > now) {
        return cache.data;
    }

    const data = await fetchManual();
    const config = getGameManualConfig();

    cache = {
        data,
        expires_at: now + config.cache_ttl_ms
    };

    return data;
};

/** Invalidate the in-memory cache, forcing next request to re-fetch */
export const invalidateManualCache = (): void => {
    cache = null;
};
