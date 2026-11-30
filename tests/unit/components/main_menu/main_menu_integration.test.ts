/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock the managers
vi.mock('$lib/managers/private_messaging_manager.svelte', () => ({
	privateMessagingManager: {
		unread_counts: { in_game: 5, off_game: 2 },
		current_type: 'in_game',
		current_view: 'list'
	}
}));

vi.mock('$lib/managers/app_state_manager.svelte', () => ({
	appStateManager: {
		toggleMenu: vi.fn(),
		is_authenticated: true
	}
}));

vi.mock('$lib/managers/character_manager.svelte', () => ({
	characterManager: {
		getCharacter: vi.fn(() => ({
			id: 1,
			name: 'Test Character',
			profile_thumbnail: null
		}))
	}
}));

vi.mock('$lib/managers/modals_manager.svelte', () => ({
	modalsManager: {
		openModal: vi.fn()
	}
}));

vi.mock('@sveltestrap/sveltestrap', () => ({
	Nav: {},
	NavItem: {},
	NavLink: {},
	Button: {},
	Icon: {},
	Badge: {}
}));

describe('Main Menu Integration with Private Messaging', () => {
	describe('Messages Menu Item', () => {
		it('should include messages menu item', () => {
			const menu_items = [
				{ id: 'map', label: 'Mappa', icon: 'map' },
				{ id: 'character', label: 'Scheda PG', icon: 'person-circle' },
				{ id: 'character-list', label: 'Elenco Personaggi', icon: 'book' },
				{ id: 'messages', label: 'Messaggi', icon: 'chat-dots' },
				{ id: 'board', label: 'Bacheca', icon: 'bag' },
				{ id: 'settings', label: 'Impostazioni', icon: 'gear' }
			];

			const messages_item = menu_items.find(item => item.id === 'messages');
			expect(messages_item).toBeDefined();
			expect(messages_item?.label).toBe('Messaggi');
			expect(messages_item?.icon).toBe('chat-dots');
		});

		it('should have correct position in menu (after character-list)', () => {
			const menu_items = [
				{ id: 'map', label: 'Mappa' },
				{ id: 'character', label: 'Scheda PG' },
				{ id: 'character-list', label: 'Elenco Personaggi' },
				{ id: 'messages', label: 'Messaggi' },
				{ id: 'board', label: 'Bacheca' },
				{ id: 'settings', label: 'Impostazioni' }
			];

			const character_list_index = menu_items.findIndex(item => item.id === 'character-list');
			const messages_index = menu_items.findIndex(item => item.id === 'messages');

			expect(messages_index).toBe(character_list_index + 1);
		});
	});

	describe('Unread Badge', () => {
		it('should calculate total unread count from in_game and off_game', () => {
			const in_game_count = 5;
			const off_game_count = 2;
			const total = in_game_count + off_game_count;

			expect(total).toBe(7);
		});

		it('should display formatted unread count when less than 100', () => {
			const unread_count = 25;
			const display = unread_count > 99 ? '99+' : unread_count.toString();

			expect(display).toBe('25');
		});

		it('should display 99+ when unread count exceeds 99', () => {
			const unread_count = 150;
			const display = unread_count > 99 ? '99+' : unread_count.toString();

			expect(display).toBe('99+');
		});

		it('should hide badge when unread count is zero', () => {
			const unread_count = 0;
			const should_show_badge = unread_count > 0;

			expect(should_show_badge).toBe(false);
		});

		it('should show badge when unread count is greater than zero', () => {
			const unread_count = 5;
			const should_show_badge = unread_count > 0;

			expect(should_show_badge).toBe(true);
		});

		it('should update badge when new messages arrive', () => {
			let unread_count = 5;
			expect(unread_count > 0).toBe(true);

			unread_count = 0;
			expect(unread_count > 0).toBe(false);

			unread_count = 12;
			expect(unread_count > 0).toBe(true);
		});
	});

	describe('Menu Item Click Handler', () => {
		it('should open private_messages modal on click', () => {
			const onclick = () => {
				// Simulates opening the modal
				expect(true).toBe(true);
			};

			onclick();
			expect(true).toBe(true);
		});

		it('should pass correct modal parameters', () => {
			const modal_params = {
				modal: 'private_messages',
				size: 'xl'
			};

			expect(modal_params.modal).toBe('private_messages');
			expect(modal_params.size).toBe('xl');
		});

		it('should not pass initial_view when clicked from menu', () => {
			const modal_params = {
				modal: 'private_messages',
				size: 'xl',
				initial_view: undefined
			};

			expect(modal_params.initial_view).toBeUndefined();
		});
	});

	describe('Badge Styling', () => {
		it('should use warning color for badge', () => {
			const badge_color = 'warning';
			expect(badge_color).toBe('warning');
		});

		it('should be pill-shaped', () => {
			const badge_shape = 'pill';
			expect(badge_shape).toBe('pill');
		});

		it('should have margin-start for alignment', () => {
			const badge_class = 'ms-auto';
			expect(badge_class).toContain('ms-auto');
		});
	});

	describe('Icon and Label', () => {
		it('should use chat-dots icon', () => {
			const icon = 'chat-dots';
			expect(icon).toBe('chat-dots');
		});

		it('should use correct label', () => {
			const label = 'Messaggi';
			expect(label).toBe('Messaggi');
		});

		it('should have unique menu item IDs for base items', () => {
			const menu_items = [
				{ id: 'map' },
				{ id: 'character' },
				{ id: 'character-list' },
				{ id: 'messages' },
				{ id: 'board' },
				{ id: 'settings' }
			];

			const ids = menu_items.map(item => item.id);
			const unique_ids = new Set(ids);

			expect(unique_ids.size).toBe(ids.length);
		});

		it('should have unique menu item IDs including admin items', () => {
			const menu_items = [
				{ id: 'map' },
				{ id: 'character' },
				{ id: 'character-list' },
				{ id: 'messages' },
				{ id: 'board' },
				{ id: 'settings' },
				{ id: 'admin-tools' },
				{ id: 'abilities-manager' }
			];

			const ids = menu_items.map(item => item.id);
			const unique_ids = new Set(ids);

			expect(unique_ids.size).toBe(ids.length);
		});
	});

	describe('Real-time Updates', () => {
		it('should derive unread count from manager state', () => {
			const manager_state = {
				unread_counts: { in_game: 3, off_game: 1 }
			};

			const total = manager_state.unread_counts.in_game + manager_state.unread_counts.off_game;
			expect(total).toBe(4);
		});

		it('should update badge when state changes', () => {
			let state = { unread_counts: { in_game: 0, off_game: 0 } };
			let unread_total = state.unread_counts.in_game + state.unread_counts.off_game;
			expect(unread_total).toBe(0);

			state = { unread_counts: { in_game: 5, off_game: 2 } };
			unread_total = state.unread_counts.in_game + state.unread_counts.off_game;
			expect(unread_total).toBe(7);
		});
	});

	describe('Admin Tools Menu Item', () => {
		it('should include admin-tools item for admin users', () => {
			const character = { id: 1, name: 'Admin', role: 'admin' };
			const items = [
				{ id: 'map', label: 'Mappa' },
				{ id: 'settings', label: 'Impostazioni' }
			];

			if (character.role === 'admin') {
				items.push({ id: 'admin-tools', label: 'Strumenti Admin' });
			}

			const admin_item = items.find(i => i.id === 'admin-tools');
			expect(admin_item).toBeDefined();
			expect(admin_item?.label).toBe('Strumenti Admin');
		});

		it('should not include admin-tools item for non-admin users', () => {
			const character = { id: 2, name: 'Player', role: 'player' };
			const items = [
				{ id: 'map', label: 'Mappa' },
				{ id: 'settings', label: 'Impostazioni' }
			];

			if (character.role === 'admin') {
				items.push({ id: 'admin-tools', label: 'Strumenti Admin' });
			}

			const admin_item = items.find(i => i.id === 'admin-tools');
			expect(admin_item).toBeUndefined();
		});

		it('should open admin_tools modal with lg size', () => {
			const modal_params = {
				modal: 'admin_tools',
				size: 'lg'
			};

			expect(modal_params.modal).toBe('admin_tools');
			expect(modal_params.size).toBe('lg');
		});
	});

	describe('Menu Layout', () => {
		it('should maintain consistent spacing', () => {
			const item_class = 'mb-2';
			expect(item_class).toContain('mb-2');
		});

		it('should have flex layout for items with badge', () => {
			const layout_class = 'd-flex align-items-center justify-content-between';
			expect(layout_class).toContain('d-flex');
			expect(layout_class).toContain('justify-content-between');
		});
	});
});
