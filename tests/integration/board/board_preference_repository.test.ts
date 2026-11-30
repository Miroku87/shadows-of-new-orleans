import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { BoardPreferenceRepository } from '$lib/database/repositories/board_preference_repository';
import { BoardThreadRepository } from '$lib/database/repositories/board_thread_repository';
import { BoardSectionRepository } from '$lib/database/repositories/board_section_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { BOARD_SECTION_TYPE } from '$lib/types/board';

describe('BoardPreferenceRepository', () => {
	let preference_repository: BoardPreferenceRepository;
	let thread_repository: BoardThreadRepository;
	let section_repository: BoardSectionRepository;
	let character_repository: CharacterRepository;
	let created_section_ids: number[] = [];
	let created_thread_ids: number[] = [];
	let created_character_ids: number[] = [];

	beforeEach(() => {
		preference_repository = new BoardPreferenceRepository();
		thread_repository = new BoardThreadRepository();
		section_repository = new BoardSectionRepository();
		character_repository = new CharacterRepository();
		created_section_ids = [];
		created_thread_ids = [];
		created_character_ids = [];
	});

	afterEach(async () => {
		// Cleanup thread preferences first
		for (const id of created_thread_ids) {
			try {
				await preference_repository.deleteThreadPreferences(id);
				await thread_repository.hardDelete(id);
			} catch {
				// Already deleted
			}
		}
		// Cleanup section preferences
		for (const id of created_section_ids) {
			try {
				await preference_repository.deleteSectionPreferences(id);
			} catch {
				// Already deleted
			}
		}
		for (const id of created_section_ids) {
			try {
				await section_repository.delete(id);
			} catch {
				// Already deleted
			}
		}
		for (const id of created_character_ids) {
			try {
				await character_repository.deleteCharacter(id);
			} catch {
				// Already deleted
			}
		}
	});

	/** Helper to create macrosection + subsection */
	const createTestSections = async () => {
		const macro = await section_repository.create({
			type: BOARD_SECTION_TYPE.MACROSECTION,
			parent_id: null,
			title: `Pref Macro ${Date.now()}`
		});
		created_section_ids.push(macro!.id);

		const sub = await section_repository.create({
			type: BOARD_SECTION_TYPE.SUBSECTION,
			parent_id: macro!.id,
			title: `Pref Sub ${Date.now()}`
		});
		created_section_ids.push(sub!.id);

		return { macro: macro!, sub: sub! };
	};

	/** Helper to create a test character */
	const createTestCharacter = async (name?: string) => {
		const id = await character_repository.createCharacter({
			email: `board-pref-test-${Date.now()}-${Math.random().toString(36).slice(2)}@test.com`,
			password: 'testpassword123',
			name: name ?? `PrefTestChar-${Date.now()}`
		});
		created_character_ids.push(id);
		return id;
	};

	/** Helper to create a thread */
	const createTestThread = async (section_id: number, author_id: number) => {
		const thread = await thread_repository.create({
			section_id,
			author_character_id: author_id,
			title: `Pref Thread ${Date.now()}`,
			message_html: '<p>Content</p>'
		});
		if (thread) {
			created_thread_ids.push(thread.id);
		}
		return thread!;
	};

	// ===== SECTION PREFERENCES =====

	describe('getSectionPreference / setSectionPreference', () => {
		it('should return null when no preference is set', async () => {
			const { macro } = await createTestSections();
			const char_id = await createTestCharacter();

			const pref = await preference_repository.getSectionPreference(char_id, macro.id);
			expect(pref).toBeNull();
		});

		it('should set and get a section preference', async () => {
			const { macro } = await createTestSections();
			const char_id = await createTestCharacter();

			await preference_repository.setSectionPreference(char_id, macro.id, true);
			const pref = await preference_repository.getSectionPreference(char_id, macro.id);

			expect(pref).toBe(true);
		});

		it('should update an existing section preference', async () => {
			const { macro } = await createTestSections();
			const char_id = await createTestCharacter();

			await preference_repository.setSectionPreference(char_id, macro.id, true);
			await preference_repository.setSectionPreference(char_id, macro.id, false);

			const pref = await preference_repository.getSectionPreference(char_id, macro.id);
			expect(pref).toBe(false);
		});
	});

	describe('getBulkSectionPreferences', () => {
		it('should return preferences for multiple sections', async () => {
			const { macro, sub } = await createTestSections();
			const char_id = await createTestCharacter();

			await preference_repository.setSectionPreference(char_id, macro.id, true);
			await preference_repository.setSectionPreference(char_id, sub.id, false);

			const prefs = await preference_repository.getBulkSectionPreferences(char_id, [macro.id, sub.id]);

			expect(prefs.get(macro.id)).toBe(true);
			expect(prefs.get(sub.id)).toBe(false);
		});

		it('should return empty map for empty input', async () => {
			const char_id = await createTestCharacter();
			const prefs = await preference_repository.getBulkSectionPreferences(char_id, []);
			expect(prefs.size).toBe(0);
		});
	});

	// ===== THREAD PREFERENCES =====

	describe('getThreadPreference / setThreadPreference', () => {
		it('should return null when no preference is set', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, char_id);

			const pref = await preference_repository.getThreadPreference(char_id, thread.id);
			expect(pref).toBeNull();
		});

		it('should set and get a thread preference', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, char_id);

			await preference_repository.setThreadPreference(char_id, thread.id, true);
			const pref = await preference_repository.getThreadPreference(char_id, thread.id);

			expect(pref).toBe(true);
		});

		it('should update an existing thread preference', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, char_id);

			await preference_repository.setThreadPreference(char_id, thread.id, true);
			await preference_repository.setThreadPreference(char_id, thread.id, false);

			const pref = await preference_repository.getThreadPreference(char_id, thread.id);
			expect(pref).toBe(false);
		});
	});

	// ===== CASCADE DISABLE =====

	describe('cascadeDisableMacrosection', () => {
		it('should disable notifications for macrosection, subsections, and their threads', async () => {
			const { macro, sub } = await createTestSections();
			const char_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, char_id);

			// Enable everything first
			await preference_repository.setSectionPreference(char_id, macro.id, true);
			await preference_repository.setSectionPreference(char_id, sub.id, true);
			await preference_repository.setThreadPreference(char_id, thread.id, true);

			// Cascade disable from macrosection
			await preference_repository.cascadeDisableMacrosection(char_id, macro.id);

			const macro_pref = await preference_repository.getSectionPreference(char_id, macro.id);
			const sub_pref = await preference_repository.getSectionPreference(char_id, sub.id);
			const thread_pref = await preference_repository.getThreadPreference(char_id, thread.id);

			expect(macro_pref).toBe(false);
			expect(sub_pref).toBe(false);
			expect(thread_pref).toBe(false);
		});
	});

	describe('cascadeDisableSubsection', () => {
		it('should disable notifications for subsection and its threads', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, char_id);

			// Enable first
			await preference_repository.setSectionPreference(char_id, sub.id, true);
			await preference_repository.setThreadPreference(char_id, thread.id, true);

			// Cascade disable from subsection
			await preference_repository.cascadeDisableSubsection(char_id, sub.id);

			const sub_pref = await preference_repository.getSectionPreference(char_id, sub.id);
			const thread_pref = await preference_repository.getThreadPreference(char_id, thread.id);

			expect(sub_pref).toBe(false);
			expect(thread_pref).toBe(false);
		});
	});

	// ===== EFFECTIVE NOTIFICATION =====

	describe('getEffectiveThreadNotification', () => {
		it('should return thread preference if set', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, char_id);

			await preference_repository.setThreadPreference(char_id, thread.id, true);

			const effective = await preference_repository.getEffectiveThreadNotification(char_id, thread.id);
			expect(effective).toBe(true);
		});

		it('should fall back to subsection preference if thread has no preference', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, char_id);

			await preference_repository.setSectionPreference(char_id, sub.id, true);

			const effective = await preference_repository.getEffectiveThreadNotification(char_id, thread.id);
			expect(effective).toBe(true);
		});

		it('should fall back to macrosection preference if subsection has no preference', async () => {
			const { macro, sub } = await createTestSections();
			const char_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, char_id);

			await preference_repository.setSectionPreference(char_id, macro.id, true);

			const effective = await preference_repository.getEffectiveThreadNotification(char_id, thread.id);
			expect(effective).toBe(true);
		});

		it('should return false as default when no preference exists at any level', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, char_id);

			const effective = await preference_repository.getEffectiveThreadNotification(char_id, thread.id);
			expect(effective).toBe(false);
		});

		it('should prioritize thread preference over section preference', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, char_id);

			// Section enabled, but thread disabled
			await preference_repository.setSectionPreference(char_id, sub.id, true);
			await preference_repository.setThreadPreference(char_id, thread.id, false);

			const effective = await preference_repository.getEffectiveThreadNotification(char_id, thread.id);
			expect(effective).toBe(false);
		});
	});
});
