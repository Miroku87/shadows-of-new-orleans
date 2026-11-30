import type { Attachment } from 'svelte/attachments';

/**
 * Normalizes Quill's HTML output:
 * - Converts <ol> containing only bullet items (data-list="bullet") to <ul>
 * - Removes data-list attributes from all <li> elements
 * Mixed lists (some bullet, some ordered in the same <ol>) are left as <ol>
 * with only the data-list attributes stripped.
 */
export const normalizeQuillHtml = (html: string): string => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    for (const ol of Array.from(doc.querySelectorAll('ol'))) {
        const items = Array.from(ol.querySelectorAll('li'));
        const all_bullet = items.length > 0 && items.every(li => li.getAttribute('data-list') === 'bullet');
        if (all_bullet) {
            const ul = doc.createElement('ul');
            ul.className = ol.className;
            while (ol.firstChild) ul.appendChild(ol.firstChild);
            ol.replaceWith(ul);
        }
    }

    for (const li of Array.from(doc.querySelectorAll('li[data-list]'))) {
        li.removeAttribute('data-list');
    }

    return doc.body.innerHTML;
};

/**
 * Strip all HTML tags from a string, returning collapsed plain text.
 * Pure (no DOM, no dependencies) so it is safe to use both on the client
 * and on the server. Intended for previews and notifications, not security.
 */
export const htmlToPlainText = (html: string): string => {
    if (!html) return '';
    return html
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();
};

/**
 * Svelte attachment that sets target="_blank" and rel="noopener noreferrer"
 * on all <a> elements inside the given node, including dynamically rendered HTML.
 */
export const externalLinks: Attachment<HTMLElement> = (node) => {
    const applyToLinks = () => {
        const links = node.querySelectorAll<HTMLAnchorElement>('a[href]');
        for (const link of links) {
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
        }
    };

    applyToLinks();

    const observer = new MutationObserver(applyToLinks);
    observer.observe(node, { childList: true, subtree: true });

    return () => observer.disconnect();
};
