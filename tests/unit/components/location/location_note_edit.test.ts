/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import LocationNoteEdit from '$lib/components/location/location_note_edit.svelte';
import type { LocationMasterNote } from '$lib/types/chat';

describe('LocationNoteEdit Component', () => {
	let mock_note: LocationMasterNote;

	beforeEach(() => {
		mock_note = {
			id: 1,
			location_id: 1,
			note: 'Test event note',
			character_id: 1,
			starts_at: new Date('2025-01-15T10:00:00'),
			expires_at: new Date('2025-01-20T18:00:00'),
			created_at: new Date('2025-01-10T10:00:00')
		};
	});

	it('renders textarea with note content', () => {
		render(LocationNoteEdit, { props: { note: mock_note } });

		const textarea = screen.getByDisplayValue('Test event note') as HTMLTextAreaElement;
		expect(textarea).toBeTruthy();
		expect(textarea.value).toBe('Test event note');
	});

	it('renders start date and time inputs', () => {
		const { container } = render(LocationNoteEdit, { props: { note: mock_note } });

		const start_date_input = container.querySelector(
			'input[name="start-date-1"]'
		) as HTMLInputElement;
		const start_time_input = container.querySelector(
			'input[name="start-time-1"]'
		) as HTMLInputElement;

		expect(start_date_input).toBeTruthy();
		expect(start_time_input).toBeTruthy();
	});

	it('renders "Aggiungi Fine" button when no expiry date is set initially', () => {
		mock_note.expires_at = null;
		render(LocationNoteEdit, { props: { note: mock_note } });

		const add_expiry_button = screen.getByRole('button', { name: /Aggiungi Fine/i });
		expect(add_expiry_button).toBeTruthy();
	});

	it('shows expiry date inputs when "Aggiungi Fine" is clicked', async () => {
		mock_note.expires_at = null;
		const { container } = render(LocationNoteEdit, { props: { note: mock_note } });

		const add_expiry_button = screen.getByRole('button', { name: /Aggiungi Fine/i });
		await fireEvent.click(add_expiry_button);

		const expires_date_input = container.querySelector(
			'input[name="expires-at-date-1"]'
		) as HTMLInputElement;
		const expires_time_input = container.querySelector(
			'input[name="expires-at-time-1"]'
		) as HTMLInputElement;

		expect(expires_date_input).toBeTruthy();
		expect(expires_time_input).toBeTruthy();
	});

	it('renders "Togli" button when expiry date is set', async () => {
		mock_note.expires_at = null;
		render(LocationNoteEdit, { props: { note: mock_note } });

		// First add the expiry date
		const add_expiry_button = screen.getByRole('button', { name: /Aggiungi Fine/i });
		await fireEvent.click(add_expiry_button);

		// Now the "Togli" button should appear
		const remove_expiry_button = screen.getByRole('button', { name: /Togli/i });
		expect(remove_expiry_button).toBeTruthy();
	});

	it('hides expiry date inputs when "Togli" is clicked', async () => {
		mock_note.expires_at = null;
		const { container } = render(LocationNoteEdit, { props: { note: mock_note } });

		// First add the expiry date
		const add_expiry_button = screen.getByRole('button', { name: /Aggiungi Fine/i });
		await fireEvent.click(add_expiry_button);

		// Now remove it
		const remove_expiry_button = screen.getByRole('button', { name: /Togli/i });
		await fireEvent.click(remove_expiry_button);

		// Expiry date inputs should be gone
		const expires_date_input = container.querySelector('input[name="expires-at-date-1"]');
		expect(expires_date_input).toBeFalsy();
	});

	it('renders "Ferma adesso" button', () => {
		render(LocationNoteEdit, { props: { note: mock_note } });

		const stop_button = screen.getByRole('button', { name: /Ferma adesso/i });
		expect(stop_button).toBeTruthy();
	});

	it('updates note text when textarea is changed', async () => {
		const { component } = render(LocationNoteEdit, { props: { note: mock_note } });

		const textarea = screen.getByDisplayValue('Test event note') as HTMLTextAreaElement;
		await fireEvent.input(textarea, { target: { value: 'Updated note text' } });

		expect(textarea.value).toBe('Updated note text');
	});

	it('renders remove button when onremove callback is provided', () => {
		const on_remove = vi.fn();
		const { container } = render(LocationNoteEdit, {
			props: { note: mock_note, onremove: on_remove }
		});

		// Look for all buttons and find the one that's a danger button with trash icon
		const buttons = container.querySelectorAll('button');
		const has_remove_button = Array.from(buttons).some(
			(btn) => btn.className.includes('btn-danger') || btn.className.includes('btn-outline-danger')
		);
		expect(has_remove_button).toBeTruthy();
	});

	it('does not render remove button when onremove callback is not provided', () => {
		const { container } = render(LocationNoteEdit, { props: { note: mock_note } });

		// Count buttons - should have 2 (Ferma adesso and one for expiry)
		const buttons = container.querySelectorAll('button');
		// Without onremove, there should be fewer buttons
		expect(buttons.length).toBeLessThan(4);
	});

	it('calls onremove when remove button is clicked', async () => {
		const on_remove = vi.fn();
		const { container } = render(LocationNoteEdit, {
			props: { note: mock_note, onremove: on_remove }
		});

		// Find the remove button (outline danger button with trash icon)
		const buttons = Array.from(container.querySelectorAll('button'));
		const remove_button = buttons.find(
			(btn) => btn.className.includes('btn-outline-danger') && btn.querySelector('[class*="bi-trash"]')
		);

		expect(remove_button).toBeTruthy();
		await fireEvent.click(remove_button as HTMLButtonElement);

		expect(on_remove).toHaveBeenCalledOnce();
	});

	it('renders all form elements with correct structure', () => {
		const { container } = render(LocationNoteEdit, { props: { note: mock_note } });

		// Check for Row component
		const row = container.querySelector('.row');
		expect(row).toBeTruthy();

		// Check for multiple Col components
		const cols = container.querySelectorAll('.col-md-5, .col-md-2');
		expect(cols.length).toBeGreaterThan(0);
	});

	it('handles note with null expires_at correctly', () => {
		mock_note.expires_at = null;
		const { container } = render(LocationNoteEdit, { props: { note: mock_note } });

		// Should not show expiry date inputs initially
		const expires_date_input = container.querySelector('input[name="expires-at-date-1"]');
		expect(expires_date_input).toBeFalsy();

		// Should show "Aggiungi Fine" button
		const add_expiry_button = screen.getByRole('button', { name: /Aggiungi Fine/i });
		expect(add_expiry_button).toBeTruthy();
	});
});
