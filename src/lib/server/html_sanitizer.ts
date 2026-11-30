// Generic server-side HTML sanitizer using sanitize-html with strict whitelists.

import sanitize from 'sanitize-html';
import { BOARD_ALLOWED_HTML_TAGS_DEFAULT } from '$lib/config/board';

/** Allowed tags for master notes (no images, no links) */
export const MASTER_NOTES_ALLOWED_TAGS = [
	'p', 'br', 'strong', 'em', 'u', 'span',
	'ul', 'ol', 'li', 'blockquote'
] as const;

/** Attributes allowed on specific tags */
const ALLOWED_ATTRIBUTES: Record<string, sanitize.AllowedAttribute[]> = {
	span: ['style'],
	img: ['src', 'alt', 'width', 'height'],
	a: ['href', 'target', 'rel']
};

/** Only allow color-related CSS properties on span */
const ALLOWED_STYLES: Record<string, Record<string, RegExp[]>> = {
	span: {
		color: [/^#[0-9a-fA-F]{3,6}$/, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/]
	}
};

/** Allowed URL schemes for links and images */
const ALLOWED_SCHEMES = ['http', 'https'];

/**
 * Build sanitize-html options from a list of allowed tags.
 * Falls back to BOARD_ALLOWED_HTML_TAGS_DEFAULT if no tags provided.
 */
const buildSanitizeOptions = (tags: readonly string[] | string[] | null): sanitize.IOptions => {
	const allowed_tags = tags ? [...tags] : [...BOARD_ALLOWED_HTML_TAGS_DEFAULT];

	return {
		allowedTags: allowed_tags,
		allowedAttributes: ALLOWED_ATTRIBUTES,
		allowedStyles: ALLOWED_STYLES,
		allowedSchemes: ALLOWED_SCHEMES,
		allowedSchemesByTag: {
			img: ['http', 'https'],
			a: ['http', 'https']
		},
		disallowedTagsMode: 'discard'
	};
};

/**
 * Sanitize HTML content, stripping all tags/attributes not in the whitelist.
 * @param html - Raw HTML input
 * @param allowed_tags - Tag whitelist (null = board defaults)
 */
export const sanitizeHtml = (html: string, allowed_tags: readonly string[] | string[] | null = null): string => {
	const options = buildSanitizeOptions(allowed_tags);
	return sanitize(html, options);
};

/**
 * Check if HTML content contains only allowed tags (no stripping needed).
 * @param html - HTML to check
 * @param allowed_tags - Tag whitelist (null = board defaults)
 */
export const isCleanHtml = (html: string, allowed_tags: readonly string[] | string[] | null = null): boolean => {
	const sanitized = sanitizeHtml(html, allowed_tags);
	return sanitized === html;
};

// Plain-text extraction lives in $lib/utils/html (pure, shared client/server).
export { htmlToPlainText } from '$lib/utils/html';
