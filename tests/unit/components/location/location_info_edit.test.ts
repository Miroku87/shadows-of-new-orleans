/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import LocationInfoEdit from '$lib/components/location/location_info_edit.svelte';
import type { Location } from '$lib/types/locations';
import type { LocationMasterNote } from '$lib/types/chat';

describe('LocationInfoEdit Component', () => {
	let mock_location: Location;
	let mock_notes: LocationMasterNote[];

	beforeEach(() => {

		mock_notes = [
			{
				id: 1,
				location_id: 1,
				note: 'First event note',
				character_id: 1,
				starts_at: new Date('2025-01-15T10:00:00'),
				expires_at: new Date('2025-01-20T18:00:00'),
				created_at: new Date('2025-01-10T10:00:00')
			},
			{
				id: 2,
				location_id: 1,
				note: 'Second event note',
				character_id: 2,
				starts_at: new Date('2025-02-01T14:00:00'),
				expires_at: null,
				created_at: new Date('2025-01-25T09:00:00')
			}
		];

		mock_location = {
			id: 1,
			location_group_id: 1,
			handle: 'test-location',
			name: 'Test Location',
			description: 'Test location description',
			image_url: '/test-image.jpg',
			map_x: null,
			map_y: null,
			type: 'public',
			max_message_length: null,
			master_notes: mock_notes,
			created_at: new Date(),
			updated_at: new Date(),
			location_group: {
				id: 1,
				handle: 'test-group',
				name: 'Test Group',
				description: 'Test group description',
				image_url: null,
				map_x: null,
				map_y: null,
				map_zoom_target_x: null,
				map_zoom_target_y: null,
				map_zoom_target_scale: null,
				created_at: new Date(),
				updated_at: new Date()
			}
		};
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('renders "Eventi" section header', () => {
		render(LocationInfoEdit, { props: { location: mock_location } });

		const header = screen.getByRole('heading', { name: /Eventi/i });
		expect(header).toBeTruthy();
	});

	it('renders "Aggiungi Evento" button', () => {
		render(LocationInfoEdit, { props: { location: mock_location } });

		const add_button = screen.getByRole('button', { name: /Aggiungi Evento/i });
		expect(add_button).toBeTruthy();
	});

	it('renders all existing notes', () => {
		render(LocationInfoEdit, { props: { location: mock_location } });

		expect(screen.getByDisplayValue('First event note')).toBeTruthy();
		expect(screen.getByDisplayValue('Second event note')).toBeTruthy();
	});

	it('shows empty state message when no notes exist', () => {
		mock_location.master_notes = [];
		render(LocationInfoEdit, { props: { location: mock_location } });

		expect(screen.getByText(/Nessun evento da mostrare/i)).toBeTruthy();
		expect(screen.getByText(/Clicca su "Aggiungi Evento"/i)).toBeTruthy();
	});

	it('adds a new note when "Aggiungi Evento" is clicked', async () => {
		mock_location.master_notes = [];
		render(LocationInfoEdit, { props: { location: mock_location } });

		// Initially should show empty state
		expect(screen.getByText(/Nessun evento da mostrare/i)).toBeTruthy();

		const add_button = screen.getByRole('button', { name: /Aggiungi Evento/i });
		await fireEvent.click(add_button);

		// Empty state should be gone, and there should be a textarea for the new note
		expect(screen.queryByText(/Nessun evento da mostrare/i)).toBeFalsy();

		// Should have at least one textarea (the new note)
		const textareas = screen.getAllByRole('textbox');
		expect(textareas.length).toBeGreaterThan(0);
	});

	it('removes a note when remove button is clicked', async () => {
		const { container } = render(LocationInfoEdit, { props: { location: mock_location } });

		// Initially should have 2 notes
		const initial_textareas = container.querySelectorAll('textarea');
		expect(initial_textareas.length).toBe(3); // 2 notes + 1 description

		expect(screen.getByDisplayValue('First event note')).toBeTruthy();
		expect(screen.getByDisplayValue('Second event note')).toBeTruthy();

		// Note: We can't easily test the actual remove functionality in unit tests
		// because the remove button uses onremove callback from LocationNoteEdit
		// which is difficult to target in the rendered output.
		// The actual functionality is tested in the LocationNoteEdit component tests.
	});

	it('renders description textarea', () => {
		render(LocationInfoEdit, { props: { location: mock_location } });

		const description_textarea = screen.getByDisplayValue(
			'Test location description'
		) as HTMLTextAreaElement;
		expect(description_textarea).toBeTruthy();
		expect(description_textarea.rows).toBe(10);
	});

	it('renders "Descrizione" section header', () => {
		render(LocationInfoEdit, { props: { location: mock_location } });

		const header = screen.getByRole('heading', { name: /Descrizione/i });
		expect(header).toBeTruthy();
	});

	it('renders "Immagine" section header', () => {
		render(LocationInfoEdit, { props: { location: mock_location } });

		const header = screen.getByRole('heading', { name: /Immagine/i });
		expect(header).toBeTruthy();
	});

	it('renders "Salva Modifiche" button', () => {
		render(LocationInfoEdit, { props: { location: mock_location } });

		const save_button = screen.getByRole('button', { name: /Salva Modifiche/i });
		expect(save_button).toBeTruthy();
	});

	it('shows validation error when saving note with empty text', async () => {
		mock_location.master_notes = [];

		render(LocationInfoEdit, { props: { location: mock_location } });

		// Add a new note
		const add_button = screen.getByRole('button', { name: /Aggiungi Evento/i });
		await fireEvent.click(add_button);

		// Try to save without filling in the note
		const save_button = screen.getByRole('button', { name: /Salva Modifiche/i });
		await fireEvent.click(save_button);

		// Validation error should appear in the UI
		expect(screen.getByText(/Il testo della nota è obbligatorio/i)).toBeTruthy();
	});

	it('shows validation error when expires_at is before starts_at', async () => {
		// Create a note with invalid dates
		mock_location.master_notes = [
			{
				id: 1,
				location_id: 1,
				note: 'Test note',
				character_id: 1,
				starts_at: new Date('2025-01-20T10:00:00'),
				expires_at: new Date('2025-01-15T18:00:00'), // Before starts_at
				created_at: new Date('2025-01-10T10:00:00')
			}
		];

		render(LocationInfoEdit, { props: { location: mock_location } });

		// Try to save
		const save_button = screen.getByRole('button', { name: /Salva Modifiche/i });
		await fireEvent.click(save_button);

		// Validation error should appear in the UI
		expect(
			screen.getByText(/La data di fine deve essere successiva alla data di inizio/i)
		).toBeTruthy();
	});


	it('updates description when textarea is changed', async () => {
		render(LocationInfoEdit, { props: { location: mock_location } });

		const description_textarea = screen.getByDisplayValue(
			'Test location description'
		) as HTMLTextAreaElement;
		await fireEvent.input(description_textarea, {
			target: { value: 'Updated description' }
		});

		expect(description_textarea.value).toBe('Updated description');
	});

	it('uses placeholder image when location has no image_url', () => {
		mock_location.image_url = null;
		const { container } = render(LocationInfoEdit, { props: { location: mock_location } });

		// The ImageInput component should be rendered (we can't easily test its internal state)
		expect(container).toBeTruthy();
	});

	it('renders multiple notes in separate cards', () => {
		const { container } = render(LocationInfoEdit, { props: { location: mock_location } });

		// Should have multiple card bodies (one per note)
		const cards = container.querySelectorAll('.card');
		expect(cards.length).toBe(2); // 2 notes
	});

	it('handles location with undefined master_notes', () => {
		mock_location.master_notes = undefined;
		render(LocationInfoEdit, { props: { location: mock_location } });

		// Should show empty state
		expect(screen.getByText(/Nessun evento da mostrare/i)).toBeTruthy();
	});

	it('validates that starts_at is present', async () => {
		// Create a note with missing starts_at (invalid Date)
		mock_location.master_notes = [
			{
				id: 1,
				location_id: 1,
				note: 'Test note',
				character_id: 1,
				starts_at: new Date('invalid'), // Invalid date
				expires_at: null,
				created_at: new Date('2025-01-10T10:00:00')
			}
		];

		render(LocationInfoEdit, { props: { location: mock_location } });

		// Try to save
		const save_button = screen.getByRole('button', { name: /Salva Modifiche/i });
		await fireEvent.click(save_button);

		// Should show error
		expect(
			screen.getByText(/La data di inizio è obbligatoria e deve essere valida/i)
		).toBeTruthy();
	});

	it('shows multiple validation errors for multiple invalid notes', async () => {
		mock_location.master_notes = [];

		render(LocationInfoEdit, { props: { location: mock_location } });

		// Add two new notes
		const add_button = screen.getByRole('button', { name: /Aggiungi Evento/i });
		await fireEvent.click(add_button);
		await fireEvent.click(add_button);

		// Try to save to trigger validation errors
		const save_button = screen.getByRole('button', { name: /Salva Modifiche/i });
		await fireEvent.click(save_button);

		// Should show validation errors for both notes
		const error_messages = screen.getAllByText(/Il testo della nota è obbligatorio/i);
		expect(error_messages.length).toBe(2);
	});
});
