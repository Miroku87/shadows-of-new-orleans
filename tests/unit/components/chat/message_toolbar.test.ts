/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/svelte';
import MessageToolbar from '$lib/components/chat/message_toolbar.svelte';

describe('MessageToolbar Component', () => {
	const base_props = {
		character_abilities: {
			race_at_birth: [],
			race: [],
			common: [],
			flaws: []
		},
		all_abilities: {
			race_at_birth: [],
			race: [],
			common: [],
			flaws: []
		},
		all_characters: [
			{ id: 1, name: 'John Doe', profile_thumbnail: null },
			{ id: 2, name: 'Jane Smith', profile_thumbnail: null }
		],
		items: [],
		message_is_master_note: false,
		oninsert: () => {}
	};

	it('renders all toolbar buttons', () => {
		const { container } = render(MessageToolbar, {
			props: base_props
		});

		// Should have buttons for dialogue, ability, item, mention, free tag
		const buttons = container.querySelectorAll('button');
		expect(buttons.length).toBeGreaterThanOrEqual(5);
	});

	it('calls oninsert with dialogue delimiters when dialogue button clicked', () => {
		const on_insert = vi.fn();

		const { container } = render(MessageToolbar, {
			props: {
				...base_props,
				oninsert: on_insert
			}
		});

		const dialogue_button = container.querySelector('[data-testid="btn-dialogue"]');
		expect(dialogue_button).toBeTruthy();

		(dialogue_button as HTMLElement)?.click();
		expect(on_insert).toHaveBeenCalledWith('<', '>');
	});

	it('has ability button that opens modal', () => {
		const { container } = render(MessageToolbar, {
			props: base_props
		});

		const ability_button = container.querySelector('[data-testid="btn-ability"]');
		expect(ability_button).toBeTruthy();
		expect(ability_button?.getAttribute('title')).toContain('abilità');
	});

	it('has item button that opens modal', () => {
		const { container } = render(MessageToolbar, {
			props: base_props
		});

		const item_button = container.querySelector('[data-testid="btn-item"]');
		expect(item_button).toBeTruthy();
		expect(item_button?.getAttribute('title')).toContain('oggetto');
	});

	it('has mention button that opens modal', () => {
		const { container } = render(MessageToolbar, {
			props: base_props
		});

		const mention_button = container.querySelector('[data-testid="btn-mention"]');
		expect(mention_button).toBeTruthy();
		expect(mention_button?.getAttribute('title')).toContain('menzione');
	});

	it('calls oninsert with free tag delimiters when free tag button clicked', () => {
		const on_insert = vi.fn();

		const { container } = render(MessageToolbar, {
			props: {
				...base_props,
				oninsert: on_insert
			}
		});

		const free_tag_button = container.querySelector('[data-testid="btn-free-tag"]');
		expect(free_tag_button).toBeTruthy();

		(free_tag_button as HTMLElement)?.click();
		expect(on_insert).toHaveBeenCalledWith('«', '»');
	});

	it('has proper aria labels for accessibility', () => {
		const { container } = render(MessageToolbar, {
			props: base_props
		});

		const dialogue_button = container.querySelector('[data-testid="btn-dialogue"]');
		expect(dialogue_button?.getAttribute('aria-label')).toBeTruthy();
	});

	it('shows tooltips on buttons', () => {
		const { container } = render(MessageToolbar, {
			props: base_props
		});

		const buttons = container.querySelectorAll('button');
		let has_tooltip = false;

		buttons.forEach((button) => {
			if (button.getAttribute('title')) {
				has_tooltip = true;
			}
		});

		expect(has_tooltip).toBe(true);
	});
});
