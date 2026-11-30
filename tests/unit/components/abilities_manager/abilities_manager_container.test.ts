/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';

// Mock dependencies
vi.mock('$lib/managers/abilities_manager.svelte', () => ({
	abilitiesManager: {
		current_view: 'list',
		selected_ability: null,
		fetchAbilities: vi.fn(),
		reset: vi.fn(),
		showList: vi.fn()
	}
}));

vi.mock('$lib/managers/modals_manager.svelte', () => ({
	modalsManager: {
		closeModal: vi.fn()
	}
}));

vi.mock('@sveltestrap/sveltestrap', () => ({
	ModalHeader: {},
	ModalBody: {}
}));

vi.mock('./ability_list.svelte', () => ({ default: {} }));
vi.mock('./ability_form.svelte', () => ({ default: {} }));

/** Replicate the title derivation logic from the component */
const getTitle = (current_view: string): string => {
	switch (current_view) {
		case 'create': return 'Crea Abilita';
		case 'edit': return 'Modifica Abilita';
		default: return 'Gestione Abilita';
	}
};

/** Replicate view routing logic */
const isViewActive = (current_view: string, target: string): boolean => {
	return current_view === target;
};

/** Replicate back button visibility logic */
const showBackButton = (current_view: string): boolean => {
	return current_view !== 'list';
};

describe('AbilitiesManager Container - view title logic', () => {
	it('should return "Gestione Abilita" for list view', () => {
		expect(getTitle('list')).toBe('Gestione Abilita');
	});

	it('should return "Crea Abilita" for create view', () => {
		expect(getTitle('create')).toBe('Crea Abilita');
	});

	it('should return "Modifica Abilita" for edit view', () => {
		expect(getTitle('edit')).toBe('Modifica Abilita');
	});

	it('should return "Gestione Abilita" for unknown view', () => {
		expect(getTitle('unknown')).toBe('Gestione Abilita');
	});
});

describe('AbilitiesManager Container - view routing', () => {
	it('should identify list view correctly', () => {
		expect(isViewActive('list', 'list')).toBe(true);
		expect(isViewActive('list', 'create')).toBe(false);
		expect(isViewActive('list', 'edit')).toBe(false);
	});

	it('should identify create view correctly', () => {
		expect(isViewActive('create', 'create')).toBe(true);
		expect(isViewActive('create', 'list')).toBe(false);
	});

	it('should identify edit view correctly', () => {
		expect(isViewActive('edit', 'edit')).toBe(true);
		expect(isViewActive('edit', 'list')).toBe(false);
	});
});

describe('AbilitiesManager Container - back button visibility', () => {
	it('should not show back button in list view', () => {
		expect(showBackButton('list')).toBe(false);
	});

	it('should show back button in create view', () => {
		expect(showBackButton('create')).toBe(true);
	});

	it('should show back button in edit view', () => {
		expect(showBackButton('edit')).toBe(true);
	});
});
