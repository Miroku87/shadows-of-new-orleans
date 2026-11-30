import { describe, it, expect } from 'vitest';
import { sanitizeBoardHtml, isCleanHtml } from '$lib/server/board/html_sanitizer';

describe('Board HTML Sanitizer', () => {
	describe('sanitizeBoardHtml', () => {
		// --- Allowed tags ---

		it('should preserve allowed block tags', () => {
			const html = '<p>Hello</p><blockquote>Quote</blockquote>';
			expect(sanitizeBoardHtml(html)).toBe(html);
		});

		it('should preserve br tags', () => {
			const html = 'Line 1<br />Line 2';
			expect(sanitizeBoardHtml(html)).toContain('Line 1');
			expect(sanitizeBoardHtml(html)).toContain('Line 2');
		});

		it('should preserve inline formatting tags', () => {
			const html = '<strong>Bold</strong> <em>Italic</em> <u>Underline</u>';
			expect(sanitizeBoardHtml(html)).toBe(html);
		});

		it('should preserve list tags', () => {
			const html = '<ul><li>Item 1</li><li>Item 2</li></ul>';
			expect(sanitizeBoardHtml(html)).toBe(html);
		});

		it('should preserve ordered list tags', () => {
			const html = '<ol><li>First</li><li>Second</li></ol>';
			expect(sanitizeBoardHtml(html)).toBe(html);
		});

		it('should preserve img with src and alt', () => {
			const html = '<img src="https://example.com/image.png" alt="Test" />';
			const result = sanitizeBoardHtml(html);
			expect(result).toContain('src="https://example.com/image.png"');
			expect(result).toContain('alt="Test"');
		});

		it('should preserve a with href', () => {
			const html = '<a href="https://example.com">Link</a>';
			expect(sanitizeBoardHtml(html)).toBe(html);
		});

		it('should preserve span with valid color style', () => {
			const html = '<span style="color:#ff0000">Red text</span>';
			expect(sanitizeBoardHtml(html)).toBe(html);
		});

		it('should preserve span with rgb color style', () => {
			const html = '<span style="color:rgb(255, 0, 0)">Red text</span>';
			expect(sanitizeBoardHtml(html)).toBe(html);
		});

		// --- Stripped tags ---

		it('should strip script tags', () => {
			const html = '<p>Safe</p><script>alert("xss")</script>';
			const result = sanitizeBoardHtml(html);
			expect(result).not.toContain('script');
			expect(result).toContain('Safe');
		});

		it('should strip iframe tags', () => {
			const html = '<p>Safe</p><iframe src="https://evil.com"></iframe>';
			const result = sanitizeBoardHtml(html);
			expect(result).not.toContain('iframe');
			expect(result).toContain('Safe');
		});

		it('should strip style tags', () => {
			const html = '<style>body{display:none}</style><p>Content</p>';
			const result = sanitizeBoardHtml(html);
			expect(result).not.toContain('style>');
			expect(result).toContain('Content');
		});

		it('should strip div tags', () => {
			const html = '<div>Content</div>';
			const result = sanitizeBoardHtml(html);
			expect(result).not.toContain('div');
			expect(result).toBe('Content');
		});

		it('should strip form and input tags', () => {
			const html = '<form><input type="text" value="hack" /></form>';
			const result = sanitizeBoardHtml(html);
			expect(result).not.toContain('form');
			expect(result).not.toContain('input');
		});

		// --- Attribute filtering ---

		it('should strip disallowed attributes from allowed tags', () => {
			const html = '<p class="evil" id="malicious">Text</p>';
			const result = sanitizeBoardHtml(html);
			expect(result).not.toContain('class');
			expect(result).not.toContain('id');
			expect(result).toContain('<p>Text</p>');
		});

		it('should strip non-color styles from span', () => {
			const html = '<span style="background:red;color:#000">Text</span>';
			const result = sanitizeBoardHtml(html);
			expect(result).not.toContain('background');
		});

		it('should strip disallowed attributes from img but keep allowed ones', () => {
			const html = '<img src="https://example.com/img.png" onload="alert(1)" width="100" />';
			const result = sanitizeBoardHtml(html);
			expect(result).not.toContain('onload');
			expect(result).toContain('src="https://example.com/img.png"');
			expect(result).toContain('width="100"');
		});

		it('should preserve width and height attributes on img', () => {
			const html = '<img src="https://example.com/img.png" width="300" height="200" alt="Photo" />';
			const result = sanitizeBoardHtml(html);
			expect(result).toContain('width="300"');
			expect(result).toContain('height="200"');
			expect(result).toContain('alt="Photo"');
			expect(result).toContain('src="https://example.com/img.png"');
		});

		it('should preserve percentage width on img', () => {
			const html = '<img src="https://example.com/img.png" width="50%" />';
			const result = sanitizeBoardHtml(html);
			expect(result).toContain('width="50%"');
		});

		it('should strip onerror attribute from img', () => {
			const html = '<img src="https://example.com/img.png" onerror="alert(1)" />';
			const result = sanitizeBoardHtml(html);
			expect(result).not.toContain('onerror');
		});

		it('should strip disallowed attributes from a but keep allowed ones', () => {
			const html = '<a href="https://example.com" onclick="alert(1)" target="_blank">Link</a>';
			const result = sanitizeBoardHtml(html);
			expect(result).not.toContain('onclick');
			expect(result).toContain('href="https://example.com"');
			expect(result).toContain('target="_blank"');
		});

		// --- XSS vectors ---

		it('should strip event handlers', () => {
			const html = '<p onmouseover="alert(1)">Hover me</p>';
			const result = sanitizeBoardHtml(html);
			expect(result).not.toContain('onmouseover');
		});

		it('should strip javascript: URLs from a href', () => {
			const html = '<a href="javascript:alert(1)">Click</a>';
			const result = sanitizeBoardHtml(html);
			expect(result).not.toContain('javascript:');
		});

		it('should strip javascript: URLs from img src', () => {
			const html = '<img src="javascript:alert(1)" />';
			const result = sanitizeBoardHtml(html);
			expect(result).not.toContain('javascript:');
		});

		it('should strip data: URLs from img src', () => {
			const html = '<img src="data:text/html,<script>alert(1)</script>" />';
			const result = sanitizeBoardHtml(html);
			expect(result).not.toContain('data:');
		});

		it('should handle nested script attempts', () => {
			const html = '<p><<script>script>alert(1)<</script>/script></p>';
			const result = sanitizeBoardHtml(html);
			// Script tags are stripped; residual text is HTML-escaped (safe)
			expect(result).not.toContain('<script>');
			expect(result).not.toContain('</script>');
		});

		// --- Custom allowed tags ---

		it('should respect custom allowed tags list', () => {
			const html = '<p>Paragraph</p><strong>Bold</strong>';
			const result = sanitizeBoardHtml(html, ['p']);
			expect(result).toContain('<p>');
			expect(result).not.toContain('<strong>');
			expect(result).toContain('Bold');
		});

		// --- Edge cases ---

		it('should handle empty string', () => {
			expect(sanitizeBoardHtml('')).toBe('');
		});

		it('should handle plain text without tags', () => {
			expect(sanitizeBoardHtml('Hello world')).toBe('Hello world');
		});

		it('should handle nested valid tags', () => {
			const html = '<p><strong>Bold <em>and italic</em></strong></p>';
			expect(sanitizeBoardHtml(html)).toBe(html);
		});
	});

	describe('isCleanHtml', () => {
		it('should return true for clean HTML', () => {
			const html = '<p>Clean content</p>';
			expect(isCleanHtml(html)).toBe(true);
		});

		it('should return false for HTML with disallowed tags', () => {
			const html = '<p>Content</p><script>alert(1)</script>';
			expect(isCleanHtml(html)).toBe(false);
		});

		it('should return true for empty string', () => {
			expect(isCleanHtml('')).toBe(true);
		});

		it('should return true for plain text', () => {
			expect(isCleanHtml('Just text')).toBe(true);
		});

		it('should return false for HTML with disallowed attributes', () => {
			const html = '<p onclick="alert(1)">Text</p>';
			expect(isCleanHtml(html)).toBe(false);
		});
	});
});
