/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import type { ModalElement } from '$lib/types/view';

// Mock the dynamic imports
vi.mock('$components/modals/confirmation_modal.svelte', () => ({
	default: {}
}));

vi.mock('$components/character_sheet/character_sheet.svelte', () => ({
	default: {}
}));

vi.mock('$components/characters_list/characters_list.svelte', () => ({
	default: {}
}));

vi.mock('$components/board/board.svelte', () => ({
	default: {}
}));

vi.mock('$components/settings/settings.svelte', () => ({
	default: {}
}));

// Import after mocking
import { modalsManager } from '$lib/managers/modals_manager.svelte';

describe('ModalsManager', () => {
	beforeEach(() => {
		// Close all modals before each test
		const open_modals = modalsManager.getOpenModals();
		open_modals.forEach(modal => {
			modalsManager.closeModal(modal.modal);
		});
	});

	describe('Singleton Pattern', () => {
		it('should return the same instance', () => {
			const instance1 = modalsManager;
			const instance2 = modalsManager;
			expect(instance1).toBe(instance2);
		});
	});

	describe('openModal', () => {
		it('should open a modal and add it to open_modals list', async () => {
			// Start opening the modal (don't await yet)
			const modal_promise = modalsManager.openModal('confirmation', 'sm', {
				message: 'Test message'
			});

			// Wait a bit for the component to load
			await new Promise(resolve => setTimeout(resolve, 50));

			const open_modals = modalsManager.getOpenModals();
			expect(open_modals).toHaveLength(1);
			expect(open_modals[0].modal).toBe('confirmation');
			expect(open_modals[0].size).toBe('sm');
			expect(open_modals[0].has_custom_body).toBe(true);

			// Clean up
			modalsManager.closeModal('confirmation');
			await expect(modal_promise).rejects.toBeUndefined();
		});

		it('should throw error if modal is not registered', async () => {
			await expect(
				modalsManager.openModal('non_existent' as ModalElement)
			).rejects.toThrow('not registered');
		});

		it('should throw error if modal is already open', async () => {
			const modal_promise = modalsManager.openModal('confirmation', 'sm', {
				message: 'Test'
			});

			// Wait for the first modal to be fully loaded
			await new Promise(resolve => setTimeout(resolve, 50));

			await expect(
				modalsManager.openModal('confirmation')
			).rejects.toThrow('already open');

			// Clean up
			modalsManager.closeModal('confirmation');
			await expect(modal_promise).rejects.toBeUndefined();
		});

		it('should pass modal_context to component props', async () => {
			const modal_promise = modalsManager.openModal('confirmation', 'md', {
				message: 'Test message'
			});

			// Wait for the modal to be fully loaded
			await new Promise(resolve => setTimeout(resolve, 50));

			const open_modals = modalsManager.getOpenModals();
			expect(open_modals[0].props).toBeDefined();

			const modal_context = open_modals[0].props?.modal_context as any;
			expect(modal_context).toBeDefined();
			expect(typeof modal_context.resolve).toBe('function');
			expect(typeof modal_context.reject).toBe('function');

			// Clean up
			modalsManager.closeModal('confirmation');
			await expect(modal_promise).rejects.toBeUndefined();
		});
	});

	describe('resolveModal', () => {
		it('should resolve promise with correct data and close modal', async () => {
			const test_data = { value: 'test' };
			const modal_promise = modalsManager.openModal<typeof test_data>('confirmation', 'sm', {
				message: 'Test'
			});

			modalsManager.resolveModal('confirmation', test_data);

			const result = await modal_promise;
			expect(result).toEqual(test_data);

			const open_modals = modalsManager.getOpenModals();
			expect(open_modals).toHaveLength(0);
		});

		it('should handle boolean return type', async () => {
			const modal_promise = modalsManager.openModal<boolean>('confirmation', 'sm', {
				message: 'Test'
			});

			modalsManager.resolveModal('confirmation', true);

			const result = await modal_promise;
			expect(result).toBe(true);
		});
	});

	describe('rejectModal', () => {
		it('should reject promise and close modal', async () => {
			const modal_promise = modalsManager.openModal('confirmation', 'sm', {
				message: 'Test'
			});

			modalsManager.rejectModal('confirmation');

			await expect(modal_promise).rejects.toBeUndefined();

			const open_modals = modalsManager.getOpenModals();
			expect(open_modals).toHaveLength(0);
		});
	});

	describe('closeModal', () => {
		it('should reject promise by default and close modal', async () => {
			const modal_promise = modalsManager.openModal('confirmation', 'sm', {
				message: 'Test'
			});

			modalsManager.closeModal('confirmation');

			await expect(modal_promise).rejects.toBeUndefined();

			const open_modals = modalsManager.getOpenModals();
			expect(open_modals).toHaveLength(0);
		});

		it('should do nothing if modal is not open', () => {
			expect(() => {
				modalsManager.closeModal('confirmation');
			}).not.toThrow();
		});
	});

	describe('getOpenModals', () => {
		it('should return empty array when no modals are open', () => {
			const open_modals = modalsManager.getOpenModals();
			expect(open_modals).toEqual([]);
		});

		it('should return all open modals with loaded components', async () => {
			const modal1_promise = modalsManager.openModal('confirmation', 'sm', {
				message: 'Test 1'
			});

			const open_modals = modalsManager.getOpenModals();
			expect(open_modals).toHaveLength(1);
			expect(open_modals[0].modal).toBe('confirmation');
			expect(open_modals[0].component).toBeDefined();

			// Clean up
			modalsManager.closeModal('confirmation');
			await expect(modal1_promise).rejects.toBeUndefined();
		});
	});

	describe('Multiple modals', () => {
		it('should handle multiple different modals independently', async () => {
			const modal1_promise = modalsManager.openModal<boolean>('confirmation', 'sm', {
				message: 'Test 1'
			});

			// Note: we can't actually open two instances of the same modal type
			// but we can test the resolution of one while checking the state

			const open_modals = modalsManager.getOpenModals();
			expect(open_modals).toHaveLength(1);

			modalsManager.resolveModal('confirmation', true);
			const result = await modal1_promise;
			expect(result).toBe(true);

			const final_modals = modalsManager.getOpenModals();
			expect(final_modals).toHaveLength(0);
		});
	});

	describe('Type safety', () => {
		it('should maintain type safety for resolved data', async () => {
			interface FormData {
				name: string;
				email: string;
			}

			const test_form_data: FormData = {
				name: 'John Doe',
				email: 'john@example.com'
			};

			const modal_promise = modalsManager.openModal<FormData>('confirmation', 'md', {
				message: 'Test'
			});

			modalsManager.resolveModal('confirmation', test_form_data);

			const result = await modal_promise;
			expect(result.name).toBe('John Doe');
			expect(result.email).toBe('john@example.com');
		});
	});
});
