/**
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import { findManualEntry, getSectionAncestorIds } from '$lib/utils/game_manual';
import { normalizeForSearch } from '$lib/utils/strings';
import type { ManualSection } from '$lib/types/game_manual';

const MANUAL_HTML = `
	<h3>Abilità attive</h3>
	<p>Atletica (Destrezza)</p>
	<p>Capacità di muoversi agilmente.</p>
	<ul><li>Rigenerazione: recupera 15 Punti Vita.</li></ul>
	<p>Telepatia: abilità di nascita dei Vampiri.</p>
	<h4>Telepatia</h4>
	<h4>Canto degli Avi (Nap time)</h4>
`;

const SECTIONS: ManualSection[] = [
	{ id: 'personaggio', title: 'Personaggio', level: 1 },
	{ id: 'abilita-comuni', title: 'Abilità comuni', level: 2 },
	{ id: 'abilita-attive', title: 'Abilità attive', level: 3 },
	{ id: 'sfighe', title: 'Sfighe', level: 2 },
	{ id: 'sistema-di-gioco', title: 'Sistema di gioco', level: 1 }
];

/**
 * Builds a container holding the sample manual HTML
 */
const buildContainer = (): HTMLElement => {
	const container = document.createElement('div');
	container.innerHTML = MANUAL_HTML;
	return container;
};

describe('normalizeForSearch', () => {
	it('ignores case, accents, curly apostrophes and extra spaces', () => {
		expect(normalizeForSearch('  Affinità   L’Animale ')).toBe("affinita l'animale");
	});
});

describe('findManualEntry', () => {
	it('finds a paragraph followed by its stat in parentheses', () => {
		expect(findManualEntry(buildContainer(), 'atletica')?.textContent).toBe('Atletica (Destrezza)');
	});

	it('finds a list item followed by a colon', () => {
		expect(findManualEntry(buildContainer(), 'Rigenerazione')?.tagName).toBe('LI');
	});

	it('prefers a heading over a paragraph with the same name', () => {
		expect(findManualEntry(buildContainer(), 'Telepatia')?.tagName).toBe('H4');
	});

	it('matches a heading with a trailing note in parentheses', () => {
		expect(findManualEntry(buildContainer(), 'Canto degli Avi')?.tagName).toBe('H4');
	});

	it('does not match a paragraph that only contains the name', () => {
		expect(findManualEntry(buildContainer(), 'agilmente')).toBeNull();
	});

	it('returns null for an empty name', () => {
		expect(findManualEntry(buildContainer(), '   ')).toBeNull();
	});
});

describe('getSectionAncestorIds', () => {
	it('returns the containing sections from the outermost', () => {
		expect(getSectionAncestorIds(SECTIONS, 'abilita-attive')).toEqual([
			'personaggio',
			'abilita-comuni'
		]);
	});

	it('returns no ancestors for a root section', () => {
		expect(getSectionAncestorIds(SECTIONS, 'sistema-di-gioco')).toEqual([]);
	});

	it('closes a sibling branch before the next section', () => {
		expect(getSectionAncestorIds(SECTIONS, 'sfighe')).toEqual(['personaggio']);
	});

	it('returns no ancestors for an unknown section', () => {
		expect(getSectionAncestorIds(SECTIONS, 'missing')).toEqual([]);
	});
});
