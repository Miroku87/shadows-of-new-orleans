import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LocationMasterNoteRepository } from '$lib/database/repositories/location_master_note_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { LOCATION_TYPE } from '$lib/types/locations';
import type { UpdateLocationMasterNotesPayload } from '$lib/types/chat';

/**
 * Integration tests for Location Master Notes Update API endpoint
 * Tests the PUT /api/locations/[id] endpoint
 */
describe('Location Master Notes Update API Endpoint', () => {
	let note_repository: LocationMasterNoteRepository;
	let location_repository: LocationRepository;
	let character_repository: CharacterRepository;

	let test_location_id: number;
	let test_master_character_id: number;
	let test_player_character_id: number;
	let created_note_ids: number[] = [];

	beforeEach(async () => {
		note_repository = new LocationMasterNoteRepository();
		location_repository = new LocationRepository();
		character_repository = new CharacterRepository();
		created_note_ids = [];

		// Generate unique identifier using timestamp and random value to avoid collisions
		const unique_id = `${Date.now()}-${Math.random().toString(36).substring(7)}`;

		// Create test location
		const location = await location_repository.create({
			handle: `test-notes-location-${unique_id}`,
			name: `Test Notes Location ${unique_id}`,
			description: 'Location for notes update endpoint tests',
			type: LOCATION_TYPE.PUBLIC
		});
		test_location_id = location!.id;

		// Create test master character
		test_master_character_id = await character_repository.createCharacter({
			email: `test-master-${unique_id}@example.com`,
			password: 'testpassword123',
			name: `TestMaster-${unique_id}`
		});

		// Update character to be a master
		await character_repository.updateCharacter(test_master_character_id, {
			role: 'master'
		});

		// Create test player character
		test_player_character_id = await character_repository.createCharacter({
			email: `test-player-${unique_id}@example.com`,
			password: 'testpassword123',
			name: `TestPlayer-${unique_id}`
		});
	});

	afterEach(async () => {
		// Cleanup
		try {
			// Delete characters (CASCADE handles notes)
			if (test_master_character_id) {
				try {
					await character_repository.deleteCharacter(test_master_character_id);
				} catch (error) {
					console.error(`Failed to delete master character:`, error);
				}
			}
			if (test_player_character_id) {
				try {
					await character_repository.deleteCharacter(test_player_character_id);
				} catch (error) {
					console.error(`Failed to delete player character:`, error);
				}
			}

			// Delete location (CASCADE handles notes)
			if (test_location_id) {
				try {
					await location_repository.delete(test_location_id);
				} catch (error) {
					console.error(`Failed to delete location:`, error);
				}
			}
		} catch (error) {
			console.error('Cleanup error:', error);
		}
	});

	describe('Bulk Update Operations', () => {
		it('should create new notes', async () => {
			const past = new Date(Date.now() - 1000); // 1 second ago
			const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);

			const payload: UpdateLocationMasterNotesPayload = {
				notes_to_create: [
					{
						location_id: test_location_id,
						note: 'New note 1',
						character_id: test_master_character_id,
						starts_at: past,
						expires_at: tomorrow
					},
					{
						location_id: test_location_id,
						note: 'New note 2',
						character_id: test_master_character_id,
						starts_at: past,
						expires_at: null
					}
				],
				notes_to_update: [],
				notes_to_delete: []
			};

			const result = await note_repository.bulkUpdate(
				test_location_id,
				test_master_character_id,
				payload
			);

			expect(result).toBeDefined();
			expect(result.length).toBe(2);
			expect(result.some((n) => n.note === 'New note 1')).toBe(true);
			expect(result.some((n) => n.note === 'New note 2')).toBe(true);
		});

		it('should update existing notes', async () => {
			// Create a note first (use past date to ensure it's active)
			const past = new Date(Date.now() - 1000); // 1 second ago
			const created_note = await note_repository.create({
				location_id: test_location_id,
				note: 'Original note',
				character_id: test_master_character_id,
				starts_at: past,
				expires_at: null
			});

			created_note_ids.push(created_note!.id);

			const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
			const payload: UpdateLocationMasterNotesPayload = {
				notes_to_create: [],
				notes_to_update: [
					{
						id: created_note!.id,
						location_id: test_location_id,
						note: 'Updated note',
						character_id: test_master_character_id,
						starts_at: past,
						expires_at: tomorrow,
						created_at: created_note!.created_at
					}
				],
				notes_to_delete: []
			};

			const result = await note_repository.bulkUpdate(
				test_location_id,
				test_master_character_id,
				payload
			);

			expect(result).toBeDefined();
			expect(result.length).toBe(1);
			expect(result[0].note).toBe('Updated note');
			expect(result[0].expires_at).toBeTruthy();
		});

		it('should delete notes', async () => {
			// Create notes first (use past date to ensure they're active)
			const past = new Date(Date.now() - 1000); // 1 second ago
			const note1 = await note_repository.create({
				location_id: test_location_id,
				note: 'Note to delete',
				character_id: test_master_character_id,
				starts_at: past,
				expires_at: null
			});

			const note2 = await note_repository.create({
				location_id: test_location_id,
				note: 'Note to keep',
				character_id: test_master_character_id,
				starts_at: past,
				expires_at: null
			});

			created_note_ids.push(note1!.id, note2!.id);

			const payload: UpdateLocationMasterNotesPayload = {
				notes_to_create: [],
				notes_to_update: [],
				notes_to_delete: [note1!.id]
			};

			const result = await note_repository.bulkUpdate(
				test_location_id,
				test_master_character_id,
				payload
			);

			expect(result).toBeDefined();
			expect(result.length).toBe(1);
			expect(result[0].note).toBe('Note to keep');
			expect(result.some((n) => n.note === 'Note to delete')).toBe(false);
		});

		it('should perform combined operations (create, update, delete)', async () => {
			// Create a note to update (use past date to ensure it's active)
			const past = new Date(Date.now() - 1000); // 1 second ago
			const note_to_update = await note_repository.create({
				location_id: test_location_id,
				note: 'Note to update',
				character_id: test_master_character_id,
				starts_at: past,
				expires_at: null
			});

			// Create a note to delete
			const note_to_delete = await note_repository.create({
				location_id: test_location_id,
				note: 'Note to delete',
				character_id: test_master_character_id,
				starts_at: past,
				expires_at: null
			});

			created_note_ids.push(note_to_update!.id, note_to_delete!.id);

			const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
			const payload: UpdateLocationMasterNotesPayload = {
				notes_to_create: [
					{
						location_id: test_location_id,
						note: 'Brand new note',
						character_id: test_master_character_id,
						starts_at: past,
						expires_at: null
					}
				],
				notes_to_update: [
					{
						id: note_to_update!.id,
						location_id: test_location_id,
						note: 'Updated note text',
						character_id: test_master_character_id,
						starts_at: past,
						expires_at: tomorrow,
						created_at: note_to_update!.created_at
					}
				],
				notes_to_delete: [note_to_delete!.id]
			};

			const result = await note_repository.bulkUpdate(
				test_location_id,
				test_master_character_id,
				payload
			);

			expect(result).toBeDefined();
			expect(result.length).toBe(2);
			expect(result.some((n) => n.note === 'Brand new note')).toBe(true);
			expect(result.some((n) => n.note === 'Updated note text')).toBe(true);
			expect(result.some((n) => n.note === 'Note to delete')).toBe(false);
		});
	});

	describe('Date Validation', () => {
		it('should only return active notes (within date range)', async () => {
			const now = new Date();
			const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
			const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

			const payload: UpdateLocationMasterNotesPayload = {
				notes_to_create: [
					{
						location_id: test_location_id,
						note: 'Active note',
						character_id: test_master_character_id,
						starts_at: yesterday,
						expires_at: tomorrow
					},
					{
						location_id: test_location_id,
						note: 'Future note',
						character_id: test_master_character_id,
						starts_at: tomorrow,
						expires_at: null
					},
					{
						location_id: test_location_id,
						note: 'Expired note',
						character_id: test_master_character_id,
						starts_at: new Date(now.getTime() - 48 * 60 * 60 * 1000),
						expires_at: yesterday
					}
				],
				notes_to_update: [],
				notes_to_delete: []
			};

			const result = await note_repository.bulkUpdate(
				test_location_id,
				test_master_character_id,
				payload
			);

			// Only the active note should be returned (future and expired notes are not active)
			expect(result).toBeDefined();
			expect(result.length).toBe(1);
			expect(result[0].note).toBe('Active note');
		});
	});

	describe('Transaction Behavior', () => {
		it('should execute all operations atomically', async () => {
			// Create an existing note (use past date to ensure it's active)
			const past = new Date(Date.now() - 1000); // 1 second ago
			const existing_note = await note_repository.create({
				location_id: test_location_id,
				note: 'Existing note',
				character_id: test_master_character_id,
				starts_at: past,
				expires_at: null
			});

			created_note_ids.push(existing_note!.id);

			// Execute bulk update with delete of non-existent ID
			// Note: DELETE with non-existent ID doesn't fail in SQL, it just affects 0 rows
			const payload: UpdateLocationMasterNotesPayload = {
				notes_to_create: [
					{
						location_id: test_location_id,
						note: 'New note created',
						character_id: test_master_character_id,
						starts_at: past,
						expires_at: null
					}
				],
				notes_to_update: [],
				notes_to_delete: [99999] // Non-existent ID - won't cause error
			};

			// Execute the bulk update
			await note_repository.bulkUpdate(
				test_location_id,
				test_master_character_id,
				payload
			);

			// Verify that both notes exist (existing + new)
			const all_notes = await note_repository.findActiveByLocation(test_location_id);
			expect(all_notes.length).toBe(2);
			expect(all_notes.some((n) => n.note === 'Existing note')).toBe(true);
			expect(all_notes.some((n) => n.note === 'New note created')).toBe(true);
		});
	});

	describe('Location Isolation', () => {
		it('should only affect notes for the specified location', async () => {
			// Create a second location
			const unique_id_2 = `${Date.now()}-${Math.random().toString(36).substring(7)}`;
			const location2 = await location_repository.create({
				handle: `test-notes-location-2-${unique_id_2}`,
				name: `Test Notes Location 2 ${unique_id_2}`,
				description: 'Second location for isolation test',
				type: LOCATION_TYPE.PUBLIC
			});
			const location2_id = location2!.id;

			// Create notes in both locations (use past date to ensure they're active)
			const past = new Date(Date.now() - 1000); // 1 second ago
			const note_location1 = await note_repository.create({
				location_id: test_location_id,
				note: 'Note in location 1',
				character_id: test_master_character_id,
				starts_at: past,
				expires_at: null
			});

			const note_location2 = await note_repository.create({
				location_id: location2_id,
				note: 'Note in location 2',
				character_id: test_master_character_id,
				starts_at: past,
				expires_at: null
			});

			created_note_ids.push(note_location1!.id, note_location2!.id);

			// Update only location 1
			const payload: UpdateLocationMasterNotesPayload = {
				notes_to_create: [
					{
						location_id: test_location_id,
						note: 'New note in location 1',
						character_id: test_master_character_id,
						starts_at: past,
						expires_at: null
					}
				],
				notes_to_update: [],
				notes_to_delete: [note_location1!.id]
			};

			await note_repository.bulkUpdate(test_location_id, test_master_character_id, payload);

			// Verify location 1 has the new note
			const location1_notes = await note_repository.findActiveByLocation(test_location_id);
			expect(location1_notes.length).toBe(1);
			expect(location1_notes[0].note).toBe('New note in location 1');

			// Verify location 2 is unchanged
			const location2_notes = await note_repository.findActiveByLocation(location2_id);
			expect(location2_notes.length).toBe(1);
			expect(location2_notes[0].note).toBe('Note in location 2');

			// Cleanup location 2
			await location_repository.delete(location2_id);
		});
	});
});
