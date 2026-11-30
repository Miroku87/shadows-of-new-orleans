import { json, error } from '@sveltejs/kit';
import { LocationMasterNoteRepository, LocationRepository } from '$lib/database';
import type { RequestHandler } from './$types';
import type { UpdateLocationMasterNotesPayload } from '$lib/types/chat';
import type { UpdateLocationData } from '$lib/types/locations';

const VALIDATION_ERROR_MESSAGES = {
	INVALID_ID: 'ID location non valido',
	UNAUTHORIZED: 'Non autorizzato',
	NOT_MASTER: 'Solo i master possono modificare le note master',
	NOT_MASTER_LOCATION: 'Solo i master possono modificare la location',
	LOCATION_NOT_FOUND: 'Location non trovata',
	INVALID_PAYLOAD: 'Payload non valido',
	EXPIRES_BEFORE_STARTS: 'La data di scadenza deve essere successiva alla data di inizio',
	NOTE_NOT_FOUND: 'Una o più note da aggiornare/eliminare non esistono o non appartengono a questa location'
} as const;

/**
 * Validates that expires_at is after starts_at
 */
const validateDates = (starts_at: Date, expires_at: Date | null): boolean => {
	if (expires_at === null) {
		return true;
	}
	return expires_at.getTime() > starts_at.getTime();
};

/**
 * Updates location master notes (bulk create, update, delete)
 */
export const PUT: RequestHandler = async ({ params, request, locals }) => {
	try {
		const location_id = parseInt(params.id);
		if (isNaN(location_id)) {
			return error(400, VALIDATION_ERROR_MESSAGES.INVALID_ID);
		}

		// Check authentication
		if (!locals.user || !locals.session) {
			return error(401, VALIDATION_ERROR_MESSAGES.UNAUTHORIZED);
		}

		// Check if user is a master
		if (!locals.user.is_master) {
			return error(403, VALIDATION_ERROR_MESSAGES.NOT_MASTER);
		}

		// Verify location exists
		const location_repo = new LocationRepository();
		const location = await location_repo.findById(location_id);
		if (!location) {
			return error(404, VALIDATION_ERROR_MESSAGES.LOCATION_NOT_FOUND);
		}

		// Parse and validate payload
		const payload: UpdateLocationMasterNotesPayload = await request.json();

		if (
			!Array.isArray(payload.notes_to_create) ||
			!Array.isArray(payload.notes_to_update) ||
			!Array.isArray(payload.notes_to_delete)
		) {
			return error(400, VALIDATION_ERROR_MESSAGES.INVALID_PAYLOAD);
		}

		// Validate notes_to_create
		for (const note of payload.notes_to_create) {
			// Check that dates are present
			if (!note.starts_at) {
				return error(400, VALIDATION_ERROR_MESSAGES.INVALID_PAYLOAD);
			}

			// Convert string dates to Date objects if needed
			const starts_at = new Date(note.starts_at);
			const expires_at = note.expires_at ? new Date(note.expires_at) : null;

			// Validate dates
			if (!validateDates(starts_at, expires_at)) {
				return error(400, VALIDATION_ERROR_MESSAGES.EXPIRES_BEFORE_STARTS);
			}

			// Update the note with parsed dates
			note.starts_at = starts_at;
			note.expires_at = expires_at;

			// Validate location_id
			if (note.location_id !== location_id) {
				return error(400, VALIDATION_ERROR_MESSAGES.INVALID_PAYLOAD);
			}
		}

		// Validate notes_to_update
		const note_repo = new LocationMasterNoteRepository();
		const existing_notes = await note_repo.findByLocation(location_id);
		const existing_note_ids = new Set(existing_notes.map((n: { id: number }) => n.id));

		for (const note of payload.notes_to_update) {
			// Check that note has id
			if (!note.id) {
				return error(400, VALIDATION_ERROR_MESSAGES.INVALID_PAYLOAD);
			}

			// Check that note exists and belongs to this location
			if (!existing_note_ids.has(note.id)) {
				return error(404, VALIDATION_ERROR_MESSAGES.NOTE_NOT_FOUND);
			}

			// Convert string dates to Date objects if needed
			const starts_at = new Date(note.starts_at);
			const expires_at = note.expires_at ? new Date(note.expires_at) : null;

			// Validate dates
			if (!validateDates(starts_at, expires_at)) {
				return error(400, VALIDATION_ERROR_MESSAGES.EXPIRES_BEFORE_STARTS);
			}

			// Update the note with parsed dates
			note.starts_at = starts_at;
			note.expires_at = expires_at;

			// Validate location_id
			if (note.location_id !== location_id) {
				return error(400, VALIDATION_ERROR_MESSAGES.INVALID_PAYLOAD);
			}
		}

		// Validate notes_to_delete
		for (const note_id of payload.notes_to_delete) {
			if (!existing_note_ids.has(note_id)) {
				return error(404, VALIDATION_ERROR_MESSAGES.NOTE_NOT_FOUND);
			}
		}

		// Execute bulk update
		const updated_notes = await note_repo.bulkUpdate(
			location_id,
			locals.user.id,
			payload
		);

		return json(updated_notes);
	} catch (err) {
		console.error('Error updating location master notes:', err);
		return error(500, 'Errore durante l\'aggiornamento delle note master');
	}
};

/**
 * Updates location basic information (description, image_url)
 */
export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	try {
		const location_id = parseInt(params.id);
		if (isNaN(location_id)) {
			return error(400, VALIDATION_ERROR_MESSAGES.INVALID_ID);
		}

		// Check authentication
		if (!locals.user || !locals.session) {
			return error(401, VALIDATION_ERROR_MESSAGES.UNAUTHORIZED);
		}

		// Check if user is a master
		if (!locals.user.is_master) {
			return error(403, VALIDATION_ERROR_MESSAGES.NOT_MASTER_LOCATION);
		}

		// Verify location exists
		const location_repo = new LocationRepository();
		const location = await location_repo.findById(location_id);
		if (!location) {
			return error(404, VALIDATION_ERROR_MESSAGES.LOCATION_NOT_FOUND);
		}

		// Parse payload
		const payload: UpdateLocationData = await request.json();

		// Update location
		const updated_location = await location_repo.update(location_id, {
			description: payload.description,
			image_url: payload.image_url
		});

		return json(updated_location);
	} catch (err) {
		console.error('Error updating location:', err);
		return error(500, 'Errore durante l\'aggiornamento della location');
	}
};
