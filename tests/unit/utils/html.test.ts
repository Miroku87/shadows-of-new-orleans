import { describe, it, expect } from 'vitest';
import { htmlToPlainText } from '$lib/utils/html';

describe('htmlToPlainText', () => {
	it('should return an empty string for empty input', () => {
		expect(htmlToPlainText('')).toBe('');
	});

	it('should leave plain text untouched', () => {
		expect(htmlToPlainText('Hello world')).toBe('Hello world');
	});

	it('should strip inline formatting tags but keep the text', () => {
		expect(htmlToPlainText('<strong>Bold</strong> and <em>italic</em>')).toBe('Bold and italic');
	});

	it('should turn block tags into spaces so words are not glued together', () => {
		expect(htmlToPlainText('<p>First</p><p>Second</p>')).toBe('First Second');
	});

	it('should collapse multiple whitespace produced by tags', () => {
		expect(htmlToPlainText('<p>One</p>   <p>Two</p>')).toBe('One Two');
	});

	it('should strip list markup', () => {
		expect(htmlToPlainText('<ul><li>A</li><li>B</li></ul>')).toBe('A B');
	});

	it('should remove links keeping only the visible text', () => {
		expect(htmlToPlainText('<a href="https://example.com">click</a>')).toBe('click');
	});

	it('should decode common HTML entities', () => {
		expect(htmlToPlainText('Tom &amp; Jerry &lt;3')).toBe('Tom & Jerry <3');
		expect(htmlToPlainText('&quot;quoted&quot;')).toBe('"quoted"');
		expect(htmlToPlainText('it&#39;s here')).toBe("it's here");
	});

	it('should decode non-breaking spaces to regular spaces', () => {
		expect(htmlToPlainText('a&nbsp;b')).toBe('a b');
	});

	it('should strip a full rich message into a readable preview', () => {
		const html = '<p><strong>Ciao</strong> a tutti</p><p>Come va?</p>';
		expect(htmlToPlainText(html)).toBe('Ciao a tutti Come va?');
	});
});
