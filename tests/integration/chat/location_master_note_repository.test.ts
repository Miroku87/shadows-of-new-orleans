import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LocationMasterNoteRepository } from '$lib/database/repositories/location_master_note_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { LOCATION_TYPE } from '$lib/types/locations';

describe('LocationMasterNoteRepository', () => {
	let note_repository: LocationMasterNoteRepository;
	let location_repository: LocationRepository;
	let character_repository: CharacterRepository;
	let test_location_id: number;
	let test_character_id: number;
	let created_note_ids: number[] = [];

	beforeEach(async () => {
		note_repository = new LocationMasterNoteRepository();
		location_repository = new LocationRepository();
		character_repository = new CharacterRepository();
		created_note_ids = [];

		// Create test location
		const location = await location_repository.create({
			handle: `test-note-location-${Date.now()}`,
			name: `Test Note Location ${Date.now()}`,
			description: 'Location for master note tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location_id = location!.id;

		// Create test character (master)
		test_character_id = await character_repository.createCharacter({
			email: `test-master-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestMasterUser-${Date.now()}`
		});
	});

	afterEach(async () => {
		// Cleanup - CASCADE will handle notes automatically
		try {
			// Cleanup main test character
			if (test_character_id) {
				try {
					await character_repository.deleteCharacter(test_character_id);
				} catch (error) {
					console.error(`Failed to delete main character:`, error);
				}
			}

			// Cleanup main test location (CASCADE handles notes)
			if (test_location_id) {
				try {
					await location_repository.delete(test_location_id);
				} catch (error) {
					console.error(`Failed to delete main location:`, error);
				}
			}
		} finally {
			// Reset arrays even if cleanup fails
			created_note_ids = [];
		}
	});

	describe('create', () => {
		it('should create a new master note', async () => {
			const now = new Date();
			const note_data = {
				location_id: test_location_id,
				note: 'This is an important master note for the location',
				character_id: test_character_id,
				starts_at: now,
				expires_at: new Date(now.getTime() + 3600000) // 1 hour later
			};

			const note = await note_repository.create(note_data);
			if (note) {
				created_note_ids.push(note.id);
			}

			expect(note).toBeTruthy();
			expect(note?.note).toBe(note_data.note);
			expect(note?.location_id).toBe(test_location_id);
			expect(note?.character_id).toBe(test_character_id);
			expect(note?.starts_at).toBeInstanceOf(Date);
			expect(note?.expires_at).toBeInstanceOf(Date);
			expect(note?.created_at).toBeInstanceOf(Date);
		});

		it('should create note without expiration', async () => {
			const note_data = {
				location_id: test_location_id,
				note: 'Permanent note without expiration',
				character_id: test_character_id,
				starts_at: new Date(),
				expires_at: null
			};

			const note = await note_repository.create(note_data);
			if (note) {
				created_note_ids.push(note.id);
			}

			expect(note).toBeTruthy();
			expect(note?.expires_at).toBeNull();
		});

		it('should create note that starts in the future', async () => {
			const future_date = new Date(Date.now() + 3600000); // 1 hour from now
			const note_data = {
				location_id: test_location_id,
				note: 'Future note',
				character_id: test_character_id,
				starts_at: future_date,
				expires_at: null
			};

			const note = await note_repository.create(note_data);
			if (note) {
				created_note_ids.push(note.id);
			}

			expect(note).toBeTruthy();
			expect(note?.starts_at.getTime()).toBeGreaterThan(Date.now());
		});
	});

	describe('findById', () => {
		it('should find note by id', async () => {
			const note_data = {
				location_id: test_location_id,
				note: 'Find me!',
				character_id: test_character_id,
				starts_at: new Date(),
				expires_at: null
			};

			const created = await note_repository.create(note_data);
			if (created) {
				created_note_ids.push(created.id);

				const found = await note_repository.findById(created.id);

				expect(found).toBeTruthy();
				expect(found?.id).toBe(created.id);
				expect(found?.note).toBe(note_data.note);
			}
		});

		it('should return null for non-existent note', async () => {
			const found = await note_repository.findById(999999);
			expect(found).toBeNull();
		});
	});

	describe('findActiveByLocation', () => {
		it('should find active notes for a location', async () => {
			const now = new Date();
			const note_data = {
				location_id: test_location_id,
				note: 'Active note',
				character_id: test_character_id,
				starts_at: new Date(now.getTime() - 1000), // Started 1 second ago
				expires_at: new Date(now.getTime() + 3600000) // Expires in 1 hour
			};

			const created = await note_repository.create(note_data);
			if (created) {
				created_note_ids.push(created.id);

				const active_notes = await note_repository.findActiveByLocation(test_location_id);

				expect(active_notes.some((n) => n.id === created.id)).toBe(true);
			}
		});

		it('should not return notes that have not started yet', async () => {
			const future_date = new Date(Date.now() + 3600000);
			const note_data = {
				location_id: test_location_id,
				note: 'Future note',
				character_id: test_character_id,
				starts_at: future_date,
				expires_at: null
			};

			const created = await note_repository.create(note_data);
			if (created) {
				created_note_ids.push(created.id);

				const active_notes = await note_repository.findActiveByLocation(test_location_id);

				expect(active_notes.some((n) => n.id === created.id)).toBe(false);
			}
		});

		it('should not return expired notes', async () => {
			const now = new Date();
			const note_data = {
				location_id: test_location_id,
				note: 'Expired note',
				character_id: test_character_id,
				starts_at: new Date(now.getTime() - 7200000), // Started 2 hours ago
				expires_at: new Date(now.getTime() - 1000) // Expired 1 second ago
			};

			const created = await note_repository.create(note_data);
			if (created) {
				created_note_ids.push(created.id);

				const active_notes = await note_repository.findActiveByLocation(test_location_id);

				expect(active_notes.some((n) => n.id === created.id)).toBe(false);
			}
		});

		it('should return notes without expiration date', async () => {
			const note_data = {
				location_id: test_location_id,
				note: 'Permanent note',
				character_id: test_character_id,
				starts_at: new Date(Date.now() - 1000),
				expires_at: null
			};

			const created = await note_repository.create(note_data);
			if (created) {
				created_note_ids.push(created.id);

				const active_notes = await note_repository.findActiveByLocation(test_location_id);

				expect(active_notes.some((n) => n.id === created.id)).toBe(true);
			}
		});
	});

	describe('update', () => {
		it('should update note content and dates', async () => {
			const note_data = {
				location_id: test_location_id,
				note: 'Original note',
				character_id: test_character_id,
				starts_at: new Date(),
				expires_at: null
			};

			const created = await note_repository.create(note_data);
			if (created) {
				created_note_ids.push(created.id);

				const new_expiration = new Date(Date.now() + 7200000); // 2 hours from now
				const update_data = {
					note: 'Updated note content',
					expires_at: new_expiration
				};

				const updated = await note_repository.update(created.id, update_data);

				expect(updated).toBeTruthy();
				expect(updated?.note).toBe('Updated note content');
				expect(updated?.expires_at).toBeInstanceOf(Date);
			}
		});

		it('should return null when updating non-existent note', async () => {
			const updated = await note_repository.update(999999, { note: 'Non-existent' });
			expect(updated).toBeNull();
		});
	});

	describe('delete', () => {
		it('should delete existing note', async () => {
			const note_data = {
				location_id: test_location_id,
				note: 'Note to delete',
				character_id: test_character_id,
				starts_at: new Date(),
				expires_at: null
			};

			const created = await note_repository.create(note_data);
			if (created) {
				await note_repository.delete(created.id);

				const found = await note_repository.findById(created.id);
				expect(found).toBeNull();
			}
		});

		it('should not throw when deleting non-existent note', async () => {
			await expect(note_repository.delete(999999)).resolves.not.toThrow();
		});
	});

	describe('findByLocation', () => {
		it('should find all notes for a location (including inactive)', async () => {
			const now = new Date();

			// Active note
			const active_note = await note_repository.create({
				location_id: test_location_id,
				note: 'Active',
				character_id: test_character_id,
				starts_at: new Date(now.getTime() - 1000),
				expires_at: new Date(now.getTime() + 3600000)
			});
			if (active_note) created_note_ids.push(active_note.id);

			// Future note
			const future_note = await note_repository.create({
				location_id: test_location_id,
				note: 'Future',
				character_id: test_character_id,
				starts_at: new Date(now.getTime() + 3600000),
				expires_at: null
			});
			if (future_note) created_note_ids.push(future_note.id);

			const all_notes = await note_repository.findByLocation(test_location_id);

			expect(all_notes.length).toBeGreaterThanOrEqual(2);
			expect(all_notes.some((n) => n.id === active_note!.id)).toBe(true);
			expect(all_notes.some((n) => n.id === future_note!.id)).toBe(true);
		});
	});
});
