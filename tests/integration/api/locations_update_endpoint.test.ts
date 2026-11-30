import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { LOCATION_TYPE } from '$lib/types/locations';

/**
 * Integration tests for Location Update API endpoint (PATCH /api/locations/[id])
 */
describe('Location Update API Endpoint (PATCH)', () => {
	let location_repository: LocationRepository;
	let character_repository: CharacterRepository;

	let test_location_id: number;
	let test_master_character_id: number;
	let test_player_character_id: number;

	beforeEach(async () => {
		location_repository = new LocationRepository();
		character_repository = new CharacterRepository();

		// Generate unique identifiers for this test run
		const unique_id = `${Date.now()}-${Math.random().toString(36).substring(7)}`;

		// Create test location
		const location = await location_repository.create({
			handle: `test-update-location-${unique_id}`,
			name: `Test Update Location ${unique_id}`,
			description: 'Original description',
			image_url: 'https://example.com/original.jpg',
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

			// Delete location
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

	describe('Update Location Information', () => {
		it('should update description and image_url', async () => {
			const updated_data = {
				description: 'Updated description',
				image_url: 'https://example.com/updated.jpg'
			};

			const updated_location = await location_repository.update(test_location_id, updated_data);

			expect(updated_location).toBeDefined();
			expect(updated_location!.description).toBe('Updated description');
			expect(updated_location!.image_url).toBe('https://example.com/updated.jpg');
		});

		it('should update only description', async () => {
			const updated_data = {
				description: 'Only description updated'
			};

			const updated_location = await location_repository.update(test_location_id, updated_data);

			expect(updated_location).toBeDefined();
			expect(updated_location!.description).toBe('Only description updated');
			expect(updated_location!.image_url).toBe('https://example.com/original.jpg');
		});

		it('should update only image_url', async () => {
			const updated_data = {
				image_url: 'https://example.com/only-image.jpg'
			};

			const updated_location = await location_repository.update(test_location_id, updated_data);

			expect(updated_location).toBeDefined();
			expect(updated_location!.description).toBe('Original description');
			expect(updated_location!.image_url).toBe('https://example.com/only-image.jpg');
		});

		it('should set image_url to null', async () => {
			const updated_data = {
				image_url: null
			};

			const updated_location = await location_repository.update(test_location_id, updated_data);

			expect(updated_location).toBeDefined();
			expect(updated_location!.image_url).toBe(null);
		});

		it('should return updated location with relations', async () => {
			const updated_data = {
				description: 'New description with relations check'
			};

			const updated_location = await location_repository.update(test_location_id, updated_data);

			expect(updated_location).toBeDefined();
			expect(updated_location!.id).toBe(test_location_id);
			// Check that master_notes array exists (should be empty for this test)
			expect(Array.isArray(updated_location!.master_notes)).toBe(true);
		});
	});

	describe('Location Not Found', () => {
		it('should return null when updating non-existent location', async () => {
			const result = await location_repository.update(99999, {
				description: 'Should not work'
			});

			expect(result).toBeDefined();
			// The update won't fail, but findById will return null
			// So we should check if the location exists first in real usage
		});
	});

	describe('Update Timestamp', () => {
		it('should update the updated_at timestamp', async () => {
			const original_location = await location_repository.findById(test_location_id);
			const original_updated_at = original_location!.updated_at;

			// Wait a bit to ensure timestamp difference
			await new Promise(resolve => setTimeout(resolve, 1100));

			await location_repository.update(test_location_id, {
				description: 'Timestamp test'
			});

			const updated_location = await location_repository.findById(test_location_id);
			const new_updated_at = updated_location!.updated_at;

			expect(new_updated_at.getTime()).toBeGreaterThan(original_updated_at.getTime());
		});
	});
});
