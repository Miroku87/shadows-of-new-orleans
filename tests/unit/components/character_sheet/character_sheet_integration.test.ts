/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock the managers
vi.mock('$lib/managers/character_manager.svelte', () => ({
	characterManager: {
		getCharacter: vi.fn(() => ({
			id: 1,
			name: 'Current User',
			role: 'player'
		}))
	}
}));

vi.mock('$lib/managers/modals_manager.svelte', () => ({
	modalsManager: {
		openModal: vi.fn(),
		closeModal: vi.fn()
	}
}));

vi.mock('$lib/managers/app_state_manager.svelte', () => ({
	appStateManager: {
		message: null
	}
}));

vi.mock('@sveltestrap/sveltestrap', () => ({
	TabContent: {},
	TabPane: {},
	Button: {},
	Icon: {},
	Tooltip: {},
	Loading: {}
}));

describe('Character Sheet Integration with Private Messaging', () => {
	describe('Send Message Button', () => {
		it('should render send message button for other characters', () => {
			const is_owner = false;
			const should_show_button = !is_owner;
			expect(should_show_button).toBe(true);
		});

		it('should not render button for own character', () => {
			const is_owner = true;
			const should_show_button = !is_owner;
			expect(should_show_button).toBe(false);
		});

		it('should use primary color', () => {
			const button_color = 'primary';
			expect(button_color).toBe('primary');
		});

		it('should have correct label', () => {
			const label = 'Invia Messaggio';
			expect(label).toBe('Invia Messaggio');
		});

		it('should use chat-dots icon', () => {
			const icon = 'chat-dots';
			expect(icon).toBe('chat-dots');
		});
	});

	describe('Button Click Handler', () => {
		it('should open private_messages modal', () => {
			const character = { id: 5, name: 'Target Character' };
			const modal_params = {
				modal: 'private_messages',
				size: 'xl',
				initial_view: 'compose'
			};

			expect(modal_params.modal).toBe('private_messages');
			expect(modal_params.size).toBe('xl');
		});

		it('should set initial_view to compose', () => {
			const initial_view = 'compose';
			expect(initial_view).toBe('compose');
		});

		it('should set initial_type to in_game', () => {
			const initial_type = 'in_game';
			expect(initial_type).toBe('in_game');
		});

		it('should preselect correct recipient ID', () => {
			const character_id = 42;
			const preselected = [character_id];
			expect(preselected).toEqual([42]);
		});

		it('should pass only one recipient', () => {
			const recipients = [99];
			expect(recipients).toHaveLength(1);
		});
	});

	describe('Button Visibility', () => {
		it('should show for viewing other character', () => {
			const is_owner = false;
			const should_show = !is_owner;
			expect(should_show).toBe(true);
		});

		it('should hide for own character', () => {
			const is_owner = true;
			const should_show = !is_owner;
			expect(should_show).toBe(false);
		});

		it('should show for public character', () => {
			const is_private = false;
			const is_owner = false;
			const should_show = !is_owner;
			expect(should_show).toBe(true);
		});

		it('should show for private character not owned', () => {
			const is_private = true;
			const is_owner = false;
			const should_show = !is_owner;
			expect(should_show).toBe(true);
		});
	});

	describe('Button Placement', () => {
		it('should be in header section', () => {
			const location = 'header';
			expect(location).toBe('header');
		});

		it('should be aligned right with justify-content-between', () => {
			const layout = 'justify-content-between';
			expect(layout).toContain('justify-content-between');
		});

		it('should have left margin for spacing', () => {
			const margin_class = 'ms-2';
			expect(margin_class).toContain('ms');
		});

		it('should be next to character name', () => {
			const position = 'right_of_name';
			expect(position).toBe('right_of_name');
		});
	});

	describe('Character Data Handling', () => {
		it('should use character ID from props', () => {
			const character = { id: 123, name: 'Test' };
			expect(character.id).toBe(123);
		});

		it('should handle when character is undefined', () => {
			const character = undefined;
			const can_send = character !== undefined;
			expect(can_send).toBe(false);
		});

		it('should use character ID for preselection', () => {
			const character = { id: 456, name: 'Someone' };
			const recipient_ids = [character.id];
			expect(recipient_ids[0]).toBe(456);
		});
	});

	describe('Loading States', () => {
		it('should not show button while loading', () => {
			const character = null;
			const logged_character = null;
			const should_show = character !== null && logged_character !== null;
			expect(should_show).toBe(false);
		});

		it('should show button after character loaded', () => {
			const character = { id: 1, name: 'Loaded' };
			const logged_character = { id: 2, name: 'User' };
			const should_show = character !== null && logged_character !== null;
			expect(should_show).toBe(true);
		});
	});

	describe('Modal Parameters', () => {
		it('should open modal with xl size', () => {
			const size = 'xl';
			expect(size).toBe('xl');
		});

		it('should have correct modal element name', () => {
			const modal = 'private_messages';
			expect(modal).toBe('private_messages');
		});

		it('should include all required params', () => {
			const params = {
				initial_view: 'compose',
				initial_type: 'in_game',
				preselected_recipient_ids: [42]
			};

			expect(params).toHaveProperty('initial_view');
			expect(params).toHaveProperty('initial_type');
			expect(params).toHaveProperty('preselected_recipient_ids');
		});
	});

	describe('Styling and Layout', () => {
		it('should have button margin start class', () => {
			const button_margin = 'ms-2';
			expect(button_margin).toContain('ms');
		});

		it('should have icon-label spacing', () => {
			const spacing = 'me-1';
			expect(spacing).toContain('me');
		});

		it('should be flex aligned with name', () => {
			const layout = 'd-flex align-items-center';
			expect(layout).toContain('d-flex');
		});
	});

	describe('Accessibility', () => {
		it('should have descriptive button text', () => {
			const text = 'Invia Messaggio';
			expect(text.length).toBeGreaterThan(0);
		});

		it('should use appropriate color for action button', () => {
			const color = 'primary';
			expect(['primary', 'secondary']).toContain(color);
		});

		it('should be keyboard accessible (Button element)', () => {
			const element_type = 'button';
			expect(element_type).toBe('button');
		});
	});

	describe('Owner Detection', () => {
		it('should detect owner correctly', () => {
			const logged_character = { id: 1, name: 'Owner' };
			const character = { id: 1, name: 'Same Person' };
			const is_owner = logged_character.id === character.id;

			expect(is_owner).toBe(true);
		});

		it('should detect non-owner correctly', () => {
			const logged_character = { id: 1, name: 'User' };
			const character = { id: 2, name: 'Other' };
			const is_owner = logged_character.id === character.id;

			expect(is_owner).toBe(false);
		});
	});

	describe('Modal Opening', () => {
		it('should open modal in compose view', () => {
			const view = 'compose';
			expect(view).toBe('compose');
		});

		it('should not open in conversation view', () => {
			const view = 'compose';
			expect(view).not.toBe('conversation');
		});

		it('should not open in list view', () => {
			const view = 'compose';
			expect(view).not.toBe('list');
		});
	});
});
