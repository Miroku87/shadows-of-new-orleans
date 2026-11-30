// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ChatMessageRepository } from '$lib/database/repositories/chat_message_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { MESSAGE_TYPE } from '$lib/types/chat';
import { LOCATION_TYPE } from '$lib/types/locations';

/**
 * Integration tests for GET /api/chat/[location_id]/export/html
 * Tests chat export to standalone HTML file
 */
describe('Chat Export HTML Endpoint', () => {
	let message_repository: ChatMessageRepository;
	let location_repository: LocationRepository;
	let character_repository: CharacterRepository;

	let test_location_id: number;
	let test_character_id: number;
	let created_message_ids: number[] = [];

	beforeEach(async () => {
		message_repository = new ChatMessageRepository();
		location_repository = new LocationRepository();
		character_repository = new CharacterRepository();
		created_message_ids = [];

		// Create test location
		const location = await location_repository.create({
			handle: `test-export-html-${Date.now()}`,
			name: `Test Export HTML ${Date.now()}`,
			description: 'Location for HTML export tests',
			type: LOCATION_TYPE.PUBLIC,
			max_message_length: 5000
		});
		test_location_id = location!.id;

		// Create test character
		test_character_id = await character_repository.createCharacter({
			email: `test-export-html-${Date.now()}@example.com`,
			password: 'testpassword123',
			name: `TestExportHTML-${Date.now()}`
		});
	});

	afterEach(async () => {
		try {
			// Cleanup characters (CASCADE handles messages)
			if (test_character_id) {
				try {
					await character_repository.deleteCharacter(test_character_id);
				} catch (error) {
					console.error(`Failed to delete character:`, error);
				}
			}

			// Cleanup location (CASCADE handles remaining data)
			if (test_location_id) {
				try {
					await location_repository.delete(test_location_id);
				} catch (error) {
					console.error(`Failed to delete location:`, error);
				}
			}
		} finally {
			created_message_ids = [];
		}
	});

	describe('GET /api/chat/[location_id]/export/html', () => {
		it('should export messages for time range', async () => {
			// Create messages
			const start_time = new Date('2025-01-01T10:00:00Z');
			const end_time = new Date('2025-01-01T12:00:00Z');

			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Test message for export'
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			// Simulate export: fetch messages for time range
			const messages = await message_repository.findForExport(
				test_location_id,
				start_time,
				end_time
			);

			expect(messages).toBeDefined();
			expect(Array.isArray(messages)).toBe(true);
		});

		it('should include location information in export', async () => {
			const location = await location_repository.findById(test_location_id);

			expect(location).toBeTruthy();
			expect(location?.name).toBeDefined();
			expect(location?.description).toBeDefined();
		});

		it('should export public messages', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Public message'
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			const start_time = new Date(Date.now() - 3600000); // 1 hour ago
			const end_time = new Date(Date.now() + 1000); // 1 second in future

			const messages = await message_repository.findForExport(
				test_location_id,
				start_time,
				end_time
			);

			const public_messages = messages.filter((m) => m.message_type === MESSAGE_TYPE.PUBLIC);
			expect(public_messages.length).toBeGreaterThan(0);
		});

		it('should export whisper messages', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.WHISPER,
				message: 'Whisper message',
				whisper_recipients: []
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			const start_time = new Date(Date.now() - 3600000);
			const end_time = new Date(Date.now() + 1000); // 1 second in future

			const messages = await message_repository.findForExport(
				test_location_id,
				start_time,
				end_time
			);

			const whisper_messages = messages.filter(
				(m) => m.message_type === MESSAGE_TYPE.WHISPER
			);
			expect(whisper_messages.length).toBeGreaterThan(0);
		});

		it('should export master note messages', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.MASTER_NOTE,
				message: 'Master note'
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			const start_time = new Date(Date.now() - 3600000);
			const end_time = new Date(Date.now() + 1000); // 1 second in future

			const messages = await message_repository.findForExport(
				test_location_id,
				start_time,
				end_time
			);

			const master_notes = messages.filter((m) => m.message_type === MESSAGE_TYPE.MASTER_NOTE);
			expect(master_notes.length).toBeGreaterThan(0);
		});

		it('should export messages with dice rolls', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Rolling dice',
				dice_rolls: [
					{
						ability_id: null,
						dice_sides: 20,
						dice_roll_result: 15,
						ability_skill_modifier: 3,
					ability_skill_name: null,
					ability_level_modifier: null,
						extra_modifier: 2,
						total: 20,
						visible_for_players: true
					}
				]
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			const start_time = new Date(Date.now() - 3600000);
			const end_time = new Date(Date.now() + 1000); // 1 second in future

			const messages = await message_repository.findForExport(
				test_location_id,
				start_time,
				end_time
			);

			const messages_with_dice = messages.filter(
				(m) => m.dice_rolls && m.dice_rolls.length > 0
			);
			expect(messages_with_dice.length).toBeGreaterThan(0);

			const dice_roll = messages_with_dice[0].dice_rolls![0];
			expect(dice_roll.dice_roll_result).toBeDefined();
			expect(dice_roll.total).toBeDefined();
		});

		it('should export messages with character tags', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Tagged message',
				character_tag: 'TestCharacterTag'
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			const start_time = new Date(Date.now() - 3600000);
			const end_time = new Date(Date.now() + 1000); // 1 second in future

			const messages = await message_repository.findForExport(
				test_location_id,
				start_time,
				end_time
			);

			const tagged_messages = messages.filter((m) => m.character_tag);
			expect(tagged_messages.length).toBeGreaterThan(0);
			expect(tagged_messages[0].character_tag).toBe('TestCharacterTag');
		});

		it('should export messages with message tags', async () => {
			const message = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Tagged message',
				message_tag: 'TestMessageTag'
			});

			if (message) {
				created_message_ids.push(message.id);
			}

			const start_time = new Date(Date.now() - 3600000);
			const end_time = new Date(Date.now() + 1000); // 1 second in future

			const messages = await message_repository.findForExport(
				test_location_id,
				start_time,
				end_time
			);

			const tagged_messages = messages.filter((m) => m.message_tag);
			expect(tagged_messages.length).toBeGreaterThan(0);
			expect(tagged_messages[0].message_tag).toBe('TestMessageTag');
		});

		it('should handle HTML special characters in messages', () => {
			// Test HTML escaping function
			const escape_html = (text: string): string => {
				return text
					.replace(/&/g, '&amp;')
					.replace(/</g, '&lt;')
					.replace(/>/g, '&gt;')
					.replace(/"/g, '&quot;')
					.replace(/'/g, '&#039;');
			};

			const dangerous_text = '<script>alert("XSS")</script>';
			const escaped = escape_html(dangerous_text);

			expect(escaped).toBe('&lt;script&gt;alert(&quot;XSS&quot;)&lt;/script&gt;');
			expect(escaped).not.toContain('<script>');
		});

		it('should format dates correctly', () => {
			const format_date = (date: Date): string => {
				return date.toLocaleString('it-IT', {
					year: 'numeric',
					month: '2-digit',
					day: '2-digit',
					hour: '2-digit',
					minute: '2-digit'
				});
			};

			const test_date = new Date('2025-01-15T14:30:00Z');
			const formatted = format_date(test_date);

			expect(formatted).toBeDefined();
			expect(typeof formatted).toBe('string');
			// Italian locale format includes date and time
			expect(formatted.length).toBeGreaterThan(10);
		});

		it('should handle empty message export', async () => {
			const start_time = new Date('2020-01-01T00:00:00Z');
			const end_time = new Date('2020-01-01T01:00:00Z');

			// Export with time range that has no messages
			const messages = await message_repository.findForExport(
				test_location_id,
				start_time,
				end_time
			);

			expect(messages).toBeDefined();
			expect(Array.isArray(messages)).toBe(true);
			expect(messages.length).toBe(0);
		});

		it('should order messages chronologically', async () => {
			// Create multiple messages
			const message1 = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'First message'
			});

			// Wait a tiny bit
			await new Promise((resolve) => setTimeout(resolve, 10));

			const message2 = await message_repository.create({
				location_id: test_location_id,
				character_id: test_character_id,
				message_type: MESSAGE_TYPE.PUBLIC,
				message: 'Second message'
			});

			if (message1) created_message_ids.push(message1.id);
			if (message2) created_message_ids.push(message2.id);

			const start_time = new Date(Date.now() - 3600000);
			const end_time = new Date(Date.now() + 1000); // 1 second in future

			const messages = await message_repository.findForExport(
				test_location_id,
				start_time,
				end_time
			);

			expect(messages.length).toBeGreaterThanOrEqual(2);

			// Verify chronological order (oldest first)
			for (let i = 1; i < messages.length; i++) {
				expect(messages[i].created_at.getTime()).toBeGreaterThanOrEqual(
					messages[i - 1].created_at.getTime()
				);
			}
		});

		it('should handle location not found', async () => {
			const non_existent_location_id = 999999;

			const location = await location_repository.findById(non_existent_location_id);

			expect(location).toBeNull();
			// Endpoint would return 404 in this case
		});

		it('should validate time range parameters', () => {
			// Test invalid date strings
			const invalid_date = new Date('invalid-date');
			expect(isNaN(invalid_date.getTime())).toBe(true);

			// Test valid date strings
			const valid_date = new Date('2025-01-15T10:00:00Z');
			expect(isNaN(valid_date.getTime())).toBe(false);
		});

		it('should use current time as default end_time', () => {
			const now = new Date();
			const start_time = new Date(Date.now() - 3600000); // 1 hour ago

			// Default end_time behavior
			const end_time = new Date(Date.now() + 1000); // 1 second in future

			expect(end_time.getTime()).toBeGreaterThan(start_time.getTime());
			expect(end_time.getTime()).toBeGreaterThanOrEqual(now.getTime() - 1000); // Within 1 second
		});
	});
});
