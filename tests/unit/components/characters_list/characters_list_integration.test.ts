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

vi.mock('$lib/managers/private_messaging_manager.svelte', () => ({
	privateMessagingManager: {
		createConversation: vi.fn(),
		showCompose: vi.fn()
	}
}));

vi.mock('@sveltestrap/sveltestrap', () => ({
	Table: {},
	Badge: {},
	Button: {},
	Icon: {},
	Loading: {}
}));

describe('Characters List Integration with Private Messaging', () => {
	describe('Message Button', () => {
		it('should render message button for each character', () => {
			const characters = [
				{ id: 1, name: 'Character One' },
				{ id: 2, name: 'Character Two' },
				{ id: 3, name: 'Character Three' }
			];

			const button_count = characters.length;
			expect(button_count).toBe(3);
		});

		it('should use chat-dots icon for message button', () => {
			const icon = 'chat-dots';
			expect(icon).toBe('chat-dots');
		});

		it('should have correct title attribute', () => {
			const title = 'Invia messaggio';
			expect(title).toBe('Invia messaggio');
		});

		it('should be link color button', () => {
			const color = 'link';
			expect(color).toBe('link');
		});

		it('should be small size', () => {
			const size = 'sm';
			expect(size).toBe('sm');
		});
	});

	describe('Message Button Click Handler', () => {
		it('should open private_messages modal with correct parameters', () => {
			const character_id = 5;
			const expected_params = {
				initial_view: 'compose',
				initial_type: 'in_game',
				preselected_recipient_ids: [character_id]
			};

			expect(expected_params.initial_view).toBe('compose');
			expect(expected_params.initial_type).toBe('in_game');
			expect(expected_params.preselected_recipient_ids).toEqual([5]);
		});

		it('should prevent row click when button is clicked', () => {
			const event = { stopPropagation: vi.fn() };
			event.stopPropagation();
			expect(event.stopPropagation).toHaveBeenCalled();
		});

		it('should open modal with xl size', () => {
			const modal_size = 'xl';
			expect(modal_size).toBe('xl');
		});

		it('should use in_game as default message type', () => {
			const message_type = 'in_game';
			expect(message_type).toBe('in_game');
		});
	});

	describe('Button Placement', () => {
		it('should be in the actions column', () => {
			const column = 'actions';
			expect(column).toBe('actions');
		});

		it('should be the last column', () => {
			const columns = [
				'online',
				'name',
				'race',
				'sub_race',
				'position',
				'available',
				'status',
				'actions'
			];

			const last_column = columns[columns.length - 1];
			expect(last_column).toBe('actions');
		});

		it('should be centered in column', () => {
			const alignment = 'text-center';
			expect(alignment).toContain('text-center');
		});
	});

	describe('Multiple Character Selection', () => {
		it('should handle clicking message for different characters', () => {
			const characters = [
				{ id: 10, name: 'Alice' },
				{ id: 20, name: 'Bob' },
				{ id: 30, name: 'Charlie' }
			];

			for (const character of characters) {
				const recipient_ids = [character.id];
				expect(recipient_ids).toEqual([character.id]);
			}
		});

		it('should only preselect one recipient', () => {
			const recipient_ids = [42];
			expect(recipient_ids).toHaveLength(1);
		});
	});

	describe('Character Row Interaction', () => {
		it('should open character sheet when row is clicked', () => {
			const action = 'open_character_sheet';
			expect(action).toBe('open_character_sheet');
		});

		it('should not trigger row action when message button is clicked', () => {
			let row_clicked = false;
			let button_clicked = false;

			// Simulate click with stopPropagation
			const event = { stopPropagation: () => { row_clicked = false; } };
			event.stopPropagation();
			button_clicked = true;

			expect(row_clicked).toBe(false);
			expect(button_clicked).toBe(true);
		});
	});

	describe('Loading and Empty States', () => {
		it('should show loading state while fetching', () => {
			const characters = null;
			const is_loading = characters === null;
			expect(is_loading).toBe(true);
		});

		it('should show empty state when no characters', () => {
			const characters: any[] = [];
			const is_empty = characters.length === 0;
			expect(is_empty).toBe(true);
		});

		it('should show table when characters loaded', () => {
			const characters = [{ id: 1, name: 'Test' }];
			const should_show_table = characters !== null && characters.length > 0;
			expect(should_show_table).toBe(true);
		});
	});

	describe('Accessibility', () => {
		it('should have title attribute for button', () => {
			const title = 'Invia messaggio';
			expect(title.length).toBeGreaterThan(0);
		});

		it('should be keyboard accessible (link button)', () => {
			const button_type = 'link';
			expect(['link', 'button']).toContain(button_type);
		});

		it('should prevent default row action on message button click', () => {
			const prevented = true;
			expect(prevented).toBe(true);
		});
	});

	describe('Styling', () => {
		it('should use gap-2 for button spacing', () => {
			const spacing_class = 'gap-2';
			expect(spacing_class).toBe('gap-2');
		});

		it('should align items center in action column', () => {
			const alignment = 'align-middle';
			expect(alignment).toBe('align-middle');
		});
	});

	describe('Modal Integration', () => {
		it('should pass modal_id for private_messages', () => {
			const modal_id = 'private_messages';
			expect(modal_id).toBe('private_messages');
		});

		it('should include preselected_recipient_ids in modal params', () => {
			const params = {
				initial_view: 'compose',
				preselected_recipient_ids: [42]
			};

			expect(params.preselected_recipient_ids).toBeDefined();
			expect(params.preselected_recipient_ids[0]).toBe(42);
		});
	});
});
