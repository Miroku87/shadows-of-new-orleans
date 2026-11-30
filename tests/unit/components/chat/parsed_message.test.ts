/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/svelte';
import ParsedMessage from '$lib/components/chat/parsed_message.svelte';
import { modalsManager } from '$lib/managers/modals_manager.svelte';
import { characterCacheManager } from '$lib/managers/character_cache_manager.svelte';
import { toastsManager } from '$lib/managers/toasts_manager.svelte';

vi.mock('$lib/managers/modals_manager.svelte', () => ({
	modalsManager: { openModal: vi.fn() }
}));

vi.mock('$lib/managers/character_cache_manager.svelte', () => ({
	characterCacheManager: { loadAll: vi.fn(), getCharacterByName: vi.fn() }
}));

vi.mock('$lib/managers/toasts_manager.svelte', () => ({
	toastsManager: { showToast: vi.fn() }
}));

const MENTIONED_CHARACTER_ID = 42;

describe('ParsedMessage Component', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(modalsManager.openModal).mockResolvedValue(undefined);
		vi.mocked(characterCacheManager.loadAll).mockResolvedValue(undefined);
	});

	it('renders plain text as simple paragraph', () => {
		const message = 'This is a plain text message';
		render(ParsedMessage, { props: { message } });

		expect(screen.getByText(message)).toBeTruthy();
	});

	it('renders dialogue with .dialogue class', () => {
		const message = '<This is dialogue>';
		const { container } = render(ParsedMessage, { props: { message } });

		const dialogue_element = container.querySelector('.dialogue');
		expect(dialogue_element).toBeTruthy();
		expect(dialogue_element?.textContent).toBe('«This is dialogue»');
	});

	it('renders item with badge and .item class', () => {
		const message = 'I use {Magic Sword}';
		const { container } = render(ParsedMessage, { props: { message } });

		const item_element = container.querySelector('.item');
		expect(item_element).toBeTruthy();
		expect(item_element?.textContent).toContain('Magic Sword');
	});

	it('renders ability with badge and .ability class', () => {
		const message = 'I cast [Fireball]';
		const { container } = render(ParsedMessage, { props: { message } });

		const ability_element = container.querySelector('.ability');
		expect(ability_element).toBeTruthy();
		expect(ability_element?.textContent).toContain('Fireball');
	});

	it('renders mention as a button', () => {
		const message = 'Hey @John@ how are you?';
		const { container } = render(ParsedMessage, { props: { message } });

		const mention_element = container.querySelector('.mention');
		expect(mention_element).toBeTruthy();
		expect(mention_element?.textContent).toBe('John');
		expect(mention_element?.tagName.toLowerCase()).toBe('button');
	});

	it('renders dialogue parsed from angle brackets', () => {
		const message = '<The room is dark and quiet>';
		const { container } = render(ParsedMessage, { props: { message } });

		const dialogue_element = container.querySelector('.dialogue');
		expect(dialogue_element).toBeTruthy();
		expect(dialogue_element?.textContent).toContain('The room is dark and quiet');
	});

	it('renders mixed special strings correctly', () => {
		const message = '@John@ says <Hello> and uses {Sword} with [Power Strike]';
		const { container } = render(ParsedMessage, { props: { message } });

		expect(container.querySelector('.mention')).toBeTruthy();
		expect(container.querySelector('.dialogue')).toBeTruthy();
		expect(container.querySelector('.item')).toBeTruthy();
		expect(container.querySelector('.ability')).toBeTruthy();
	});

	it('opens the game manual on the clicked ability', () => {
		const { container } = render(ParsedMessage, { props: { message: 'I cast [Fireball]' } });

		(container.querySelector('.ability') as HTMLElement).click();

		expect(modalsManager.openModal).toHaveBeenCalledWith('game_manual', 'xl', {
			search_text: 'Fireball'
		});
	});

	it('opens the character sheet of the clicked mention', async () => {
		vi.mocked(characterCacheManager.getCharacterByName).mockReturnValue({
			id: MENTIONED_CHARACTER_ID,
			name: 'John',
			profile_thumbnail: null,
			role: 'player'
		});
		const { container } = render(ParsedMessage, { props: { message: '@John@' } });

		(container.querySelector('.mention') as HTMLElement).click();

		await waitFor(() => {
			expect(modalsManager.openModal).toHaveBeenCalledWith('character_sheet', 'xl', {
				character_id: MENTIONED_CHARACTER_ID
			});
		});
		expect(characterCacheManager.getCharacterByName).toHaveBeenCalledWith('John');
	});

	it('warns when the mentioned character is not found', async () => {
		vi.mocked(characterCacheManager.getCharacterByName).mockReturnValue(undefined);
		const { container } = render(ParsedMessage, { props: { message: '@Ghost@' } });

		(container.querySelector('.mention') as HTMLElement).click();

		await waitFor(() => {
			expect(toastsManager.showToast).toHaveBeenCalledWith(
				'Personaggio "Ghost" non trovato',
				'warning'
			);
		});
		expect(modalsManager.openModal).not.toHaveBeenCalled();
	});

	it('escapes special strings that are incomplete', () => {
		const message = 'Incomplete @mention and [item';
		render(ParsedMessage, { props: { message } });

		// Should render as plain text since they're incomplete
		expect(screen.getByText(/Incomplete @mention and \[item/)).toBeTruthy();
	});
});
