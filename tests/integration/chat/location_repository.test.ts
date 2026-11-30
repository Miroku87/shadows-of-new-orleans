import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { LocationMasterNoteRepository } from '$lib/database/repositories/location_master_note_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { LOCATION_TYPE } from '$lib/types/locations';

describe('LocationRepository', () => {
	let repository: LocationRepository;
	let created_location_ids: number[] = [];

	beforeEach(() => {
		repository = new LocationRepository();
		created_location_ids = [];
	});

	afterEach(async () => {
		// Cleanup: remove test locations created during tests
		for (const location_id of created_location_ids) {
			try {
				await repository.delete(location_id);
			} catch (error) {
				console.warn(`Failed to delete test location ${location_id}:`, error);
			}
		}
		created_location_ids = [];
	});

	describe('create', () => {
		it('should create a new location with valid data', async () => {
			const location_data = {
				handle: `test-location-${Date.now()}`,
				name: `Test Location ${Date.now()}`,
				description: 'A test location for integration tests',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			};

			const location = await repository.create(location_data);
			if (location) {
				created_location_ids.push(location.id);
			}

			expect(location).toBeTruthy();
			expect(location?.name).toBe(location_data.name);
			expect(location?.description).toBe(location_data.description);
			expect(location?.type).toBe(LOCATION_TYPE.PUBLIC);
			expect(location?.max_message_length).toBe(5000);
			expect(location?.created_at).toBeInstanceOf(Date);
			expect(location?.updated_at).toBeInstanceOf(Date);
		});

		it('should create location with location_group_id', async () => {
			const location_data = {
				location_group_id: 1, // Assuming location_group with id 1 exists from seed
				handle: `grouped-location-${Date.now()}`,
				name: `Grouped Location ${Date.now()}`,
				description: 'Location with a group',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 3000
			};

			const location = await repository.create(location_data);
			if (location) {
				created_location_ids.push(location.id);
			}

			expect(location).toBeTruthy();
			expect(location?.location_group_id).toBe(1);
		});

		it('should create private location', async () => {
			const location_data = {
				handle: `private-location-${Date.now()}`,
				name: `Private Location ${Date.now()}`,
				description: 'A private location',
				type: LOCATION_TYPE.PRIVATE,
				max_message_length: 2000
			};

			const location = await repository.create(location_data);
			if (location) {
				created_location_ids.push(location.id);
			}

			expect(location).toBeTruthy();
			expect(location?.type).toBe(LOCATION_TYPE.PRIVATE);
		});
	});

	describe('findById', () => {
		it('should find existing location by id', async () => {
			const location_data = {
				handle: `find-test-${Date.now()}`,
				name: `Find Test ${Date.now()}`,
				description: 'Location to be found',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			};

			const created = await repository.create(location_data);
			if (created) {
				created_location_ids.push(created.id);

				const found = await repository.findById(created.id);

				expect(found).toBeTruthy();
				expect(found?.id).toBe(created.id);
				expect(found?.name).toBe(location_data.name);
			}
		});

		it('should return null for non-existent location', async () => {
			const found = await repository.findById(999999);
			expect(found).toBeNull();
		});
	});

	describe('findByHandle', () => {
		it('should find existing location by handle', async () => {
			const unique_handle = `find-handle-test-${Date.now()}`;
			const location_data = {
				handle: unique_handle,
				name: `Find By Handle Test ${Date.now()}`,
				description: 'Location to be found by handle',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			};

			const created = await repository.create(location_data);
			if (created) {
				created_location_ids.push(created.id);

				const found = await repository.findByHandle(unique_handle);

				expect(found).toBeTruthy();
				expect(found?.id).toBe(created.id);
				expect(found?.handle).toBe(unique_handle);
				expect(found?.name).toBe(location_data.name);
			}
		});

		it('should return null for non-existent handle', async () => {
			const found = await repository.findByHandle('non-existent-handle-12345');
			expect(found).toBeNull();
		});

		it('should find location with location_group', async () => {
			const unique_handle = `handle-with-group-${Date.now()}`;
			const location_data = {
				location_group_id: 1, // Assuming location_group with id 1 exists from seed
				handle: unique_handle,
				name: `Handle With Group ${Date.now()}`,
				description: 'Location with group to be found by handle',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			};

			const created = await repository.create(location_data);
			if (created) {
				created_location_ids.push(created.id);

				const found = await repository.findByHandle(unique_handle);

				expect(found).toBeTruthy();
				expect(found?.handle).toBe(unique_handle);
				expect(found?.location_group_id).toBe(1);
				expect(found?.location_group).toBeTruthy();
			}
		});
	});

	describe('findAll', () => {
		it('should return all locations', async () => {
			const location_data_1 = {
				handle: `findall-test-1-${Date.now()}`,
				name: `FindAll Test 1 ${Date.now()}`,
				description: 'First test location',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			};

			const location_data_2 = {
				handle: `findall-test-2-${Date.now()}`,
				name: `FindAll Test 2 ${Date.now()}`,
				description: 'Second test location',
				type: LOCATION_TYPE.PRIVATE,
				max_message_length: 3000
			};

			const created_1 = await repository.create(location_data_1);
			const created_2 = await repository.create(location_data_2);

			if (created_1) created_location_ids.push(created_1.id);
			if (created_2) created_location_ids.push(created_2.id);

			const all_locations = await repository.findAll();

			expect(all_locations.length).toBeGreaterThanOrEqual(2);
			expect(all_locations.some((l) => l.name === location_data_1.name)).toBe(true);
			expect(all_locations.some((l) => l.name === location_data_2.name)).toBe(true);
		});
	});

	describe('update', () => {
		it('should update location data', async () => {
			const location_data = {
				handle: `update-test-${Date.now()}`,
				name: `Update Test ${Date.now()}`,
				description: 'Original description',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			};

			const created = await repository.create(location_data);
			if (created) {
				created_location_ids.push(created.id);

				const update_data = {
					name: `Updated Name ${Date.now()}`,
					description: 'Updated description',
					max_message_length: 10000
				};

				const updated = await repository.update(created.id, update_data);

				expect(updated).toBeTruthy();
				expect(updated?.name).toBe(update_data.name);
				expect(updated?.description).toBe(update_data.description);
				expect(updated?.max_message_length).toBe(10000);
				expect(updated?.type).toBe(LOCATION_TYPE.PUBLIC); // Should remain unchanged
			}
		});

		it('should return null when updating non-existent location', async () => {
			const updated = await repository.update(999999, { name: 'Non-existent' });
			expect(updated).toBeNull();
		});
	});

	describe('delete', () => {
		it('should delete existing location', async () => {
			const location_data = {
				handle: `delete-test-${Date.now()}`,
				name: `Delete Test ${Date.now()}`,
				description: 'Location to be deleted',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			};

			const created = await repository.create(location_data);
			if (created) {
				await repository.delete(created.id);

				const found = await repository.findById(created.id);
				expect(found).toBeNull();
			}
		});

		it('should not throw when deleting non-existent location', async () => {
			await expect(repository.delete(999999)).resolves.not.toThrow();
		});
	});

	describe('findByGroupId', () => {
		it('should find locations by group id', async () => {
			const location_data = {
				location_group_id: 1, // Assuming seed data
				handle: `group-test-${Date.now()}`,
				name: `Group Test ${Date.now()}`,
				description: 'Location in group',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			};

			const created = await repository.create(location_data);
			if (created) {
				created_location_ids.push(created.id);

				const locations = await repository.findByGroupId(1);

				expect(locations.length).toBeGreaterThanOrEqual(1);
				expect(locations.some((l) => l.id === created.id)).toBe(true);
			}
		});

		it('should return empty array for group with no locations', async () => {
			const locations = await repository.findByGroupId(999999);
			expect(locations).toEqual([]);
		});
	});

	describe('master_notes relation', () => {
		let note_repository: LocationMasterNoteRepository;
		let character_repository: CharacterRepository;
		let test_character_id: number;

		beforeEach(async () => {
			note_repository = new LocationMasterNoteRepository();
			character_repository = new CharacterRepository();

			// Create test character for notes
			test_character_id = await character_repository.createCharacter({
				email: `test-notes-${Date.now()}@example.com`,
				password: 'testpassword123',
				name: `TestNotesUser-${Date.now()}`
			});
		});

		afterEach(async () => {
			// Cleanup test character (CASCADE will handle notes)
			if (test_character_id) {
				try {
					await character_repository.deleteCharacter(test_character_id);
				} catch (error) {
					console.warn(`Failed to delete test character ${test_character_id}:`, error);
				}
			}
		});

		it('should load master_notes when finding location by id', async () => {
			const location_data = {
				handle: `notes-test-${Date.now()}`,
				name: `Notes Test ${Date.now()}`,
				description: 'Location with master notes',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			};

			const created_location = await repository.create(location_data);
			if (created_location) {
				created_location_ids.push(created_location.id);

				// Create an active master note
				const now = new Date();
				await note_repository.create({
					location_id: created_location.id,
					note: 'Active test note',
					character_id: test_character_id,
					starts_at: new Date(now.getTime() - 1000),
					expires_at: new Date(now.getTime() + 3600000)
				});

				const found = await repository.findById(created_location.id);

				expect(found).toBeTruthy();
				expect(found?.master_notes).toBeDefined();
				expect(Array.isArray(found?.master_notes)).toBe(true);
				expect(found?.master_notes?.length).toBeGreaterThanOrEqual(1);
				expect(found?.master_notes?.some((n) => n.note === 'Active test note')).toBe(true);
			}
		});

		it('should include only active master notes', async () => {
			const location_data = {
				handle: `active-notes-test-${Date.now()}`,
				name: `Active Notes Test ${Date.now()}`,
				description: 'Location with mixed notes',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			};

			const created_location = await repository.create(location_data);
			if (created_location) {
				created_location_ids.push(created_location.id);

				const now = new Date();

				// Active note
				await note_repository.create({
					location_id: created_location.id,
					note: 'Active note',
					character_id: test_character_id,
					starts_at: new Date(now.getTime() - 1000),
					expires_at: new Date(now.getTime() + 3600000)
				});

				// Future note (not started yet)
				await note_repository.create({
					location_id: created_location.id,
					note: 'Future note',
					character_id: test_character_id,
					starts_at: new Date(now.getTime() + 3600000),
					expires_at: null
				});

				// Expired note
				await note_repository.create({
					location_id: created_location.id,
					note: 'Expired note',
					character_id: test_character_id,
					starts_at: new Date(now.getTime() - 7200000),
					expires_at: new Date(now.getTime() - 1000)
				});

				const found = await repository.findById(created_location.id);

				expect(found?.master_notes).toBeDefined();
				expect(found?.master_notes?.length).toBe(1);
				expect(found?.master_notes?.[0].note).toBe('Active note');
			}
		});

		it('should load master_notes when finding by handle', async () => {
			const unique_handle = `handle-notes-test-${Date.now()}`;
			const location_data = {
				handle: unique_handle,
				name: `Handle Notes Test ${Date.now()}`,
				description: 'Location with notes found by handle',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			};

			const created_location = await repository.create(location_data);
			if (created_location) {
				created_location_ids.push(created_location.id);

				// Create an active note
				const now = new Date();
				await note_repository.create({
					location_id: created_location.id,
					note: 'Note via handle',
					character_id: test_character_id,
					starts_at: new Date(now.getTime() - 1000),
					expires_at: null
				});

				const found = await repository.findByHandle(unique_handle);

				expect(found).toBeTruthy();
				expect(found?.master_notes).toBeDefined();
				expect(found?.master_notes?.length).toBeGreaterThanOrEqual(1);
				expect(found?.master_notes?.some((n) => n.note === 'Note via handle')).toBe(true);
			}
		});

		it('should load master_notes for all locations in findAll()', async () => {
			const location_data = {
				handle: `findall-notes-test-${Date.now()}`,
				name: `FindAll Notes Test ${Date.now()}`,
				description: 'Location with notes in findAll',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			};

			const created_location = await repository.create(location_data);
			if (created_location) {
				created_location_ids.push(created_location.id);

				// Create an active note
				const now = new Date();
				await note_repository.create({
					location_id: created_location.id,
					note: 'Note in findAll',
					character_id: test_character_id,
					starts_at: new Date(now.getTime() - 1000),
					expires_at: null
				});

				const all_locations = await repository.findAll();

				const found_location = all_locations.find((l) => l.id === created_location.id);
				expect(found_location).toBeTruthy();
				expect(found_location?.master_notes).toBeDefined();
				expect(Array.isArray(found_location?.master_notes)).toBe(true);
			}
		});

		it('should return empty master_notes array when no active notes exist', async () => {
			const location_data = {
				handle: `no-notes-test-${Date.now()}`,
				name: `No Notes Test ${Date.now()}`,
				description: 'Location without notes',
				type: LOCATION_TYPE.PUBLIC,
				max_message_length: 5000
			};

			const created_location = await repository.create(location_data);
			if (created_location) {
				created_location_ids.push(created_location.id);

				const found = await repository.findById(created_location.id);

				expect(found).toBeTruthy();
				expect(found?.master_notes).toBeDefined();
				expect(Array.isArray(found?.master_notes)).toBe(true);
				expect(found?.master_notes?.length).toBe(0);
			}
		});
	});
});
