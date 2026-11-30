/**
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import Divider from '$components/ui/divider.svelte';
import VintageTitle from '$components/ui/vintage_title.svelte';
import Frame from '$components/ui/frame.svelte';

describe('Divider', () => {
	it('renders a separator with the default scroll variant', () => {
		render(Divider);
		const separator = screen.getByRole('separator');
		expect(separator.classList.contains('sono-divider--scroll')).toBe(true);
		expect(separator.classList.contains('sono-divider--plain')).toBe(false);
	});

	it('applies the requested variant and plain modifier', () => {
		render(Divider, { props: { variant: 'arch', plain: true } });
		const separator = screen.getByRole('separator');
		expect(separator.classList.contains('sono-divider--arch')).toBe(true);
		expect(separator.classList.contains('sono-divider--plain')).toBe(true);
	});

	it('hides the glyph from assistive technology', () => {
		const { container } = render(Divider);
		const glyph = container.querySelector('.sono-divider__glyph');
		expect(glyph?.getAttribute('aria-hidden')).toBe('true');
	});
});

describe('VintageTitle', () => {
	it('renders an h1 by default with the text once for assistive technology', () => {
		render(VintageTitle, { props: { text: 'Jackson Square' } });
		const heading = screen.getByRole('heading', { level: 1 });
		expect(heading.classList.contains('sono-title--hero')).toBe(false);
		expect(heading.querySelector('.sono-title__shadow')?.getAttribute('aria-hidden')).toBe('true');
		expect(heading.querySelector('.sono-title__text')?.textContent).toBe('Jackson Square');
	});

	it('renders the requested level and hero size', () => {
		render(VintageTitle, { props: { text: 'Bacheca', level: 2, hero: true } });
		const heading = screen.getByRole('heading', { level: 2 });
		expect(heading.classList.contains('sono-title--hero')).toBe(true);
	});
});

describe('Frame', () => {
	const children = createRawSnippet(() => ({ render: () => '<p>Contenuto incorniciato</p>' }));

	it('renders its children inside the content area', () => {
		const { container } = render(Frame, { props: { children } });
		const content = container.querySelector('.sono-frame__content');
		expect(content?.textContent).toContain('Contenuto incorniciato');
	});

	it('renders two decorative crests hidden from assistive technology', () => {
		const { container } = render(Frame, { props: { children } });
		const crests = container.querySelectorAll('.sono-frame__crest');
		expect(crests).toHaveLength(2);
		crests.forEach((crest) => expect(crest.getAttribute('aria-hidden')).toBe('true'));
	});

	it('adds the extra class to the wrapper', () => {
		const { container } = render(Frame, { props: { children, class: 'login-frame' } });
		expect(container.querySelector('.sono-frame')?.classList.contains('login-frame')).toBe(true);
	});
});
