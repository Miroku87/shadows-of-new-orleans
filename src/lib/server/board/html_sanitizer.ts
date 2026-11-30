// Re-export from the shared sanitizer for backward compatibility.
// Board-specific aliases preserved for existing consumers.

export { sanitizeHtml as sanitizeBoardHtml, isCleanHtml } from '$lib/server/html_sanitizer';
