import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { BoardSectionRepository } from '$lib/database/repositories/board_section_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { BOARD_SECTION_TYPE } from '$lib/types/board';

describe('BoardSectionRepository', () => {
	let repository: BoardSectionRepository;
	let character_repository: CharacterRepository;
	let created_section_ids: number[] = [];
	let created_character_ids: number[] = [];

	beforeEach(() => {
		repository = new BoardSectionRepository();
		character_repository = new CharacterRepository();
		created_section_ids = [];
		created_character_ids = [];
	});

	afterEach(async () => {
		// Cleanup sections (cascade deletes moderators, allowed characters)
		for (const id of created_section_ids) {
			try {
				await repository.delete(id);
			} catch {
				// Section might have already been deleted
			}
		}

		// Cleanup characters
		for (const id of created_character_ids) {
			try {
				await character_repository.deleteCharacter(id);
			} catch {
				// Character might have already been deleted
			}
		}
	});

	/**
	 * Helper to create a test macrosection
	 */
	const createTestMacrosection = async (title?: string) => {
		const section = await repository.create({
			type: BOARD_SECTION_TYPE.MACROSECTION,
			parent_id: null,
			title: title ?? `Test Macro ${Date.now()}`
		});
		if (section) {
			created_section_ids.push(section.id);
		}
		return section;
	};

	/**
	 * Helper to create a test subsection
	 */
	const createTestSubsection = async (parent_id: number, title?: string) => {
		const section = await repository.create({
			type: BOARD_SECTION_TYPE.SUBSECTION,
			parent_id,
			title: title ?? `Test Sub ${Date.now()}`
		});
		if (section) {
			created_section_ids.push(section.id);
		}
		return section;
	};

	/**
	 * Helper to create a test character
	 */
	const createTestCharacter = async (name?: string) => {
		const id = await character_repository.createCharacter({
			email: `board-test-${Date.now()}-${Math.random().toString(36).slice(2)}@test.com`,
			password: 'testpassword123',
			name: name ?? `BoardTestChar-${Date.now()}`
		});
		created_character_ids.push(id);
		return id;
	};

	// ===== CRUD =====

	describe('create', () => {
		it('should create a macrosection', async () => {
			const section = await createTestMacrosection();

			expect(section).not.toBeNull();
			expect(section!.type).toBe(BOARD_SECTION_TYPE.MACROSECTION);
			expect(section!.parent_id).toBeNull();
			expect(section!.title).toContain('Test Macro');
			expect(section!.display_order).toBeGreaterThanOrEqual(0);
		});

		it('should create a subsection with parent_id', async () => {
			const macro = await createTestMacrosection();
			const sub = await createTestSubsection(macro!.id);

			expect(sub).not.toBeNull();
			expect(sub!.type).toBe(BOARD_SECTION_TYPE.SUBSECTION);
			expect(sub!.parent_id).toBe(macro!.id);
		});

		it('should auto-increment display_order for macrosections', async () => {
			const macro1 = await createTestMacrosection('Order A');
			const macro2 = await createTestMacrosection('Order B');

			expect(macro2!.display_order).toBeGreaterThan(macro1!.display_order);
		});

		it('should auto-increment display_order for subsections within the same parent', async () => {
			const macro = await createTestMacrosection();
			const sub1 = await createTestSubsection(macro!.id, 'Sub A');
			const sub2 = await createTestSubsection(macro!.id, 'Sub B');

			expect(sub2!.display_order).toBeGreaterThan(sub1!.display_order);
		});
	});

	describe('findById', () => {
		it('should return a section by id', async () => {
			const created = await createTestMacrosection();
			const found = await repository.findById(created!.id);

			expect(found).not.toBeNull();
			expect(found!.id).toBe(created!.id);
			expect(found!.title).toBe(created!.title);
		});

		it('should return null for nonexistent id', async () => {
			const found = await repository.findById(999999);
			expect(found).toBeNull();
		});
	});

	describe('findAll', () => {
		it('should return all sections', async () => {
			await createTestMacrosection();
			const results = await repository.findAll();

			expect(Array.isArray(results)).toBe(true);
			expect(results.length).toBeGreaterThanOrEqual(1);
		});

		it('should filter by type macrosection', async () => {
			await createTestMacrosection();
			const results = await repository.findAll(BOARD_SECTION_TYPE.MACROSECTION);

			results.forEach(section => {
				expect(section.type).toBe(BOARD_SECTION_TYPE.MACROSECTION);
			});
		});

		it('should filter by type subsection', async () => {
			const macro = await createTestMacrosection();
			await createTestSubsection(macro!.id);
			const results = await repository.findAll(BOARD_SECTION_TYPE.SUBSECTION);

			results.forEach(section => {
				expect(section.type).toBe(BOARD_SECTION_TYPE.SUBSECTION);
			});
		});

		it('should return sections ordered by display_order ascending', async () => {
			const results = await repository.findAll();

			for (let i = 1; i < results.length; i++) {
				expect(results[i].display_order).toBeGreaterThanOrEqual(results[i - 1].display_order);
			}
		});
	});

	describe('findSubsectionsByParentId', () => {
		it('should return subsections for a parent macrosection', async () => {
			const macro = await createTestMacrosection();
			const sub1 = await createTestSubsection(macro!.id, 'Sub 1');
			const sub2 = await createTestSubsection(macro!.id, 'Sub 2');

			const subs = await repository.findSubsectionsByParentId(macro!.id);

			expect(subs.length).toBeGreaterThanOrEqual(2);
			const sub_ids = subs.map(s => s.id);
			expect(sub_ids).toContain(sub1!.id);
			expect(sub_ids).toContain(sub2!.id);
		});

		it('should return subsections ordered by display_order', async () => {
			const macro = await createTestMacrosection();
			await createTestSubsection(macro!.id);
			await createTestSubsection(macro!.id);

			const subs = await repository.findSubsectionsByParentId(macro!.id);

			for (let i = 1; i < subs.length; i++) {
				expect(subs[i].display_order).toBeGreaterThanOrEqual(subs[i - 1].display_order);
			}
		});

		it('should return empty array for macrosection with no subsections', async () => {
			const macro = await createTestMacrosection();
			const subs = await repository.findSubsectionsByParentId(macro!.id);
			expect(subs).toEqual([]);
		});
	});

	describe('update', () => {
		it('should update section title', async () => {
			const created = await createTestMacrosection();
			const new_title = `Updated Title ${Date.now()}`;
			const updated = await repository.update(created!.id, { title: new_title });

			expect(updated).not.toBeNull();
			expect(updated!.title).toBe(new_title);
		});

		it('should update updated_at timestamp', async () => {
			const created = await createTestMacrosection();
			// Small delay to ensure timestamp difference
			await new Promise(resolve => setTimeout(resolve, 50));
			const updated = await repository.update(created!.id, { title: 'New Title' });

			expect(updated!.updated_at.getTime()).toBeGreaterThanOrEqual(created!.updated_at.getTime());
		});
	});

	describe('delete', () => {
		it('should delete a macrosection', async () => {
			const created = await createTestMacrosection();
			await repository.delete(created!.id);
			// Remove from cleanup list since we deleted it manually
			created_section_ids = created_section_ids.filter(id => id !== created!.id);

			const found = await repository.findById(created!.id);
			expect(found).toBeNull();
		});

		it('should cascade delete subsections when deleting a macrosection', async () => {
			const macro = await createTestMacrosection();
			const sub = await createTestSubsection(macro!.id);

			await repository.delete(macro!.id);
			// Remove from cleanup list
			created_section_ids = created_section_ids.filter(id => id !== macro!.id && id !== sub!.id);

			const found_macro = await repository.findById(macro!.id);
			const found_sub = await repository.findById(sub!.id);
			expect(found_macro).toBeNull();
			expect(found_sub).toBeNull();
		});
	});

	describe('updateOrder', () => {
		it('should reorder sections based on array position', async () => {
			const macro1 = await createTestMacrosection('Order First');
			const macro2 = await createTestMacrosection('Order Second');
			const macro3 = await createTestMacrosection('Order Third');

			// Reverse the order
			await repository.updateOrder([macro3!.id, macro2!.id, macro1!.id]);

			const reordered1 = await repository.findById(macro1!.id);
			const reordered2 = await repository.findById(macro2!.id);
			const reordered3 = await repository.findById(macro3!.id);

			expect(reordered3!.display_order).toBe(0);
			expect(reordered2!.display_order).toBe(1);
			expect(reordered1!.display_order).toBe(2);
		});
	});

	// ===== ALLOWED CHARACTERS =====

	describe('setAllowedCharacters / getAllowedCharacters', () => {
		it('should set and get allowed characters for a section', async () => {
			const section = await createTestMacrosection();
			const char1 = await createTestCharacter('AllowedChar1');
			const char2 = await createTestCharacter('AllowedChar2');

			await repository.setAllowedCharacters(section!.id, [char1, char2]);
			const allowed = await repository.getAllowedCharacters(section!.id);

			expect(allowed.length).toBe(2);
			expect(allowed).toContain(char1);
			expect(allowed).toContain(char2);
		});

		it('should return empty array when no allowed characters are set', async () => {
			const section = await createTestMacrosection();
			const allowed = await repository.getAllowedCharacters(section!.id);
			expect(allowed).toEqual([]);
		});

		it('should replace existing allowed characters', async () => {
			const section = await createTestMacrosection();
			const char1 = await createTestCharacter('ReplaceChar1');
			const char2 = await createTestCharacter('ReplaceChar2');
			const char3 = await createTestCharacter('ReplaceChar3');

			await repository.setAllowedCharacters(section!.id, [char1, char2]);
			await repository.setAllowedCharacters(section!.id, [char3]);

			const allowed = await repository.getAllowedCharacters(section!.id);
			expect(allowed.length).toBe(1);
			expect(allowed).toContain(char3);
			expect(allowed).not.toContain(char1);
			expect(allowed).not.toContain(char2);
		});

		it('should clear allowed characters when setting empty array', async () => {
			const section = await createTestMacrosection();
			const char1 = await createTestCharacter('ClearChar');

			await repository.setAllowedCharacters(section!.id, [char1]);
			await repository.setAllowedCharacters(section!.id, []);

			const allowed = await repository.getAllowedCharacters(section!.id);
			expect(allowed).toEqual([]);
		});
	});

	// ===== MODERATORS =====

	describe('setModerators / getModerators', () => {
		it('should set and get moderators for a section', async () => {
			const section = await createTestMacrosection();
			const char1 = await createTestCharacter('Mod1');
			const char2 = await createTestCharacter('Mod2');

			await repository.setModerators(section!.id, [char1, char2]);
			const mods = await repository.getModerators(section!.id);

			expect(mods.length).toBe(2);
			expect(mods).toContain(char1);
			expect(mods).toContain(char2);
		});

		it('should return empty array when no moderators are set', async () => {
			const section = await createTestMacrosection();
			const mods = await repository.getModerators(section!.id);
			expect(mods).toEqual([]);
		});

		it('should replace existing moderators', async () => {
			const section = await createTestMacrosection();
			const char1 = await createTestCharacter('ReplaceMod1');
			const char2 = await createTestCharacter('ReplaceMod2');

			await repository.setModerators(section!.id, [char1]);
			await repository.setModerators(section!.id, [char2]);

			const mods = await repository.getModerators(section!.id);
			expect(mods.length).toBe(1);
			expect(mods).toContain(char2);
			expect(mods).not.toContain(char1);
		});
	});

	describe('addModerator / removeModerator', () => {
		it('should add a single moderator', async () => {
			const section = await createTestMacrosection();
			const char1 = await createTestCharacter('AddMod');

			await repository.addModerator(section!.id, char1);
			const mods = await repository.getModerators(section!.id);

			expect(mods.length).toBe(1);
			expect(mods).toContain(char1);
		});

		it('should remove a single moderator', async () => {
			const section = await createTestMacrosection();
			const char1 = await createTestCharacter('RemoveMod1');
			const char2 = await createTestCharacter('RemoveMod2');

			await repository.setModerators(section!.id, [char1, char2]);
			await repository.removeModerator(section!.id, char1);

			const mods = await repository.getModerators(section!.id);
			expect(mods.length).toBe(1);
			expect(mods).toContain(char2);
			expect(mods).not.toContain(char1);
		});

		it('should throw on duplicate moderator (unique constraint)', async () => {
			const section = await createTestMacrosection();
			const char1 = await createTestCharacter('DupMod');

			await repository.addModerator(section!.id, char1);
			await expect(repository.addModerator(section!.id, char1)).rejects.toThrow();
		});
	});

	describe('getModeratorCharacters', () => {
		it('should return moderator character info with name and role', async () => {
			const section = await createTestMacrosection();
			const char1 = await createTestCharacter('ModInfo');

			await repository.addModerator(section!.id, char1);
			const mod_chars = await repository.getModeratorCharacters(section!.id);

			expect(mod_chars.length).toBe(1);
			expect(mod_chars[0].id).toBe(char1);
			expect(mod_chars[0].name).toContain('ModInfo');
			expect(mod_chars[0]).toHaveProperty('profile_image');
			expect(mod_chars[0]).toHaveProperty('profile_thumbnail');
			expect(mod_chars[0]).toHaveProperty('role');
		});
	});

	describe('getEffectiveModerators', () => {
		it('should return only own moderators for a macrosection', async () => {
			const macro = await createTestMacrosection();
			const char1 = await createTestCharacter('MacroMod');

			await repository.addModerator(macro!.id, char1);
			const effective = await repository.getEffectiveModerators(macro!.id);

			expect(effective.length).toBe(1);
			expect(effective).toContain(char1);
		});

		it('should merge own and parent moderators for a subsection', async () => {
			const macro = await createTestMacrosection();
			const sub = await createTestSubsection(macro!.id);
			const parent_mod = await createTestCharacter('ParentMod');
			const sub_mod = await createTestCharacter('SubMod');

			await repository.addModerator(macro!.id, parent_mod);
			await repository.addModerator(sub!.id, sub_mod);

			const effective = await repository.getEffectiveModerators(sub!.id);

			expect(effective.length).toBe(2);
			expect(effective).toContain(parent_mod);
			expect(effective).toContain(sub_mod);
		});

		it('should deduplicate when same character is moderator of both parent and subsection', async () => {
			const macro = await createTestMacrosection();
			const sub = await createTestSubsection(macro!.id);
			const shared_mod = await createTestCharacter('SharedMod');

			await repository.addModerator(macro!.id, shared_mod);
			await repository.addModerator(sub!.id, shared_mod);

			const effective = await repository.getEffectiveModerators(sub!.id);

			expect(effective.length).toBe(1);
			expect(effective).toContain(shared_mod);
		});

		it('should return empty array for nonexistent section', async () => {
			const effective = await repository.getEffectiveModerators(999999);
			expect(effective).toEqual([]);
		});
	});

	describe('getEffectiveModeratorCharacters', () => {
		it('should return character info for all effective moderators', async () => {
			const macro = await createTestMacrosection();
			const sub = await createTestSubsection(macro!.id);
			const parent_mod = await createTestCharacter('EffParentMod');
			const sub_mod = await createTestCharacter('EffSubMod');

			await repository.addModerator(macro!.id, parent_mod);
			await repository.addModerator(sub!.id, sub_mod);

			const effective_chars = await repository.getEffectiveModeratorCharacters(sub!.id);

			expect(effective_chars.length).toBe(2);
			const ids = effective_chars.map(c => c.id);
			expect(ids).toContain(parent_mod);
			expect(ids).toContain(sub_mod);

			effective_chars.forEach(char => {
				expect(char).toHaveProperty('id');
				expect(char).toHaveProperty('name');
				expect(char).toHaveProperty('profile_image');
				expect(char).toHaveProperty('profile_thumbnail');
				expect(char).toHaveProperty('role');
			});
		});

		it('should return empty array when no effective moderators', async () => {
			const macro = await createTestMacrosection();
			const effective_chars = await repository.getEffectiveModeratorCharacters(macro!.id);
			expect(effective_chars).toEqual([]);
		});
	});
});
