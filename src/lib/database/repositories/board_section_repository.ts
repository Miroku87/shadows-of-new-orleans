// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-02-19
//

import { eq, and, inArray, asc, sql } from 'drizzle-orm';
import { database_connection } from '../connection';
import {
	board_sections,
	board_section_moderators,
	board_section_allowed_characters,
	characters
} from '../schema';
import {
	BOARD_SECTION_TYPE,
	type BoardSectionType,
	type CreateSectionData,
	type UpdateSectionData,
	type BoardSection,
	type BoardCharacterInfo
} from '$lib/types/board';

/**
 * Repository for board section CRUD and related operations (moderators, allowed characters)
 */
export class BoardSectionRepository {
	private db: ReturnType<typeof database_connection.getDB>;

	constructor() {
		this.db = database_connection.getDB();
	}

	// ===== SECTION CRUD =====

	/**
	 * Find all sections, optionally filtered by type
	 */
	async findAll(type?: BoardSectionType): Promise<BoardSection[]> {
		if (type) {
			return this.db
				.select()
				.from(board_sections)
				.where(eq(board_sections.type, type))
				.orderBy(asc(board_sections.display_order));
		}

		return this.db
			.select()
			.from(board_sections)
			.orderBy(asc(board_sections.display_order));
	}

	/**
	 * Find a section by ID
	 */
	async findById(id: number): Promise<BoardSection | null> {
		const result = await this.db
			.select()
			.from(board_sections)
			.where(eq(board_sections.id, id))
			.limit(1);

		return result[0] ?? null;
	}

	/**
	 * Find subsections for a given parent macrosection, ordered by display_order
	 */
	async findSubsectionsByParentId(parent_id: number): Promise<BoardSection[]> {
		return this.db
			.select()
			.from(board_sections)
			.where(
				and(
					eq(board_sections.parent_id, parent_id),
					eq(board_sections.type, BOARD_SECTION_TYPE.SUBSECTION)
				)
			)
			.orderBy(asc(board_sections.display_order));
	}

	/**
	 * Create a new section
	 */
	async create(data: CreateSectionData): Promise<BoardSection | null> {
		const now = new Date();

		// Get the next display_order for this type/parent context
		const max_order_result = await this.db
			.select({ max_order: sql<number>`COALESCE(MAX(${board_sections.display_order}), -1)` })
			.from(board_sections)
			.where(
				data.type === BOARD_SECTION_TYPE.SUBSECTION && data.parent_id
					? and(
						eq(board_sections.parent_id, data.parent_id),
						eq(board_sections.type, BOARD_SECTION_TYPE.SUBSECTION)
					)
					: eq(board_sections.type, BOARD_SECTION_TYPE.MACROSECTION)
			);

		const next_order = (max_order_result[0]?.max_order ?? -1) + 1;

		const result = await this.db.insert(board_sections).values({
			type: data.type,
			parent_id: data.parent_id,
			title: data.title,
			display_order: next_order,
			created_at: now,
			updated_at: now
		});

		return this.findById(Number(result[0].insertId));
	}

	/**
	 * Update a section
	 */
	async update(id: number, data: UpdateSectionData): Promise<BoardSection | null> {
		const now = new Date();
		await this.db
			.update(board_sections)
			.set({ ...data, updated_at: now })
			.where(eq(board_sections.id, id));

		return this.findById(id);
	}

	/**
	 * Delete a section (cascade deletes subsections, moderators, allowed_characters via FK)
	 */
	async delete(id: number): Promise<void> {
		// First delete subsections (their FK cascades handle moderators/allowed_chars)
		await this.db
			.delete(board_sections)
			.where(eq(board_sections.parent_id, id));

		// Then delete the section itself
		await this.db
			.delete(board_sections)
			.where(eq(board_sections.id, id));
	}

	/**
	 * Update the display_order of sections based on the given array of IDs
	 * The position in the array determines the new display_order
	 */
	async updateOrder(section_ids: number[]): Promise<void> {
		for (let i = 0; i < section_ids.length; i++) {
			await this.db
				.update(board_sections)
				.set({ display_order: i, updated_at: new Date() })
				.where(eq(board_sections.id, section_ids[i]));
		}
	}

	// ===== ALLOWED CHARACTERS =====

	/**
	 * Get allowed character IDs for a section (empty array means visible to all)
	 */
	async getAllowedCharacters(section_id: number): Promise<number[]> {
		const rows = await this.db
			.select({ character_id: board_section_allowed_characters.character_id })
			.from(board_section_allowed_characters)
			.where(eq(board_section_allowed_characters.section_id, section_id));

		return rows.map(r => r.character_id);
	}

	/**
	 * Replace all allowed characters for a section (empty array = visible to all)
	 */
	async setAllowedCharacters(section_id: number, character_ids: number[]): Promise<void> {
		// Delete existing
		await this.db
			.delete(board_section_allowed_characters)
			.where(eq(board_section_allowed_characters.section_id, section_id));

		if (character_ids.length === 0) {
			return;
		}

		const now = new Date();
		const values = character_ids.map(character_id => ({
			section_id,
			character_id,
			created_at: now
		}));

		await this.db.insert(board_section_allowed_characters).values(values);
	}

	// ===== MODERATORS =====

	/**
	 * Get moderator character IDs for a section
	 */
	async getModerators(section_id: number): Promise<number[]> {
		const rows = await this.db
			.select({ character_id: board_section_moderators.character_id })
			.from(board_section_moderators)
			.where(eq(board_section_moderators.section_id, section_id));

		return rows.map(r => r.character_id);
	}

	/**
	 * Get moderator character info (with name, image, role) for a section
	 */
	async getModeratorCharacters(section_id: number): Promise<BoardCharacterInfo[]> {
		const rows = await this.db
			.select({
				id: characters.id,
				name: characters.name,
				profile_image: characters.profile_image,
				profile_thumbnail: characters.profile_thumbnail,
				role: characters.role
			})
			.from(board_section_moderators)
			.innerJoin(characters, eq(board_section_moderators.character_id, characters.id))
			.where(eq(board_section_moderators.section_id, section_id));

		return rows.map(r => ({
			id: r.id,
			name: r.name,
			profile_image: r.profile_image,
			profile_thumbnail: r.profile_thumbnail,
			role: r.role as BoardCharacterInfo['role']
		}));
	}

	/**
	 * Replace all moderators for a section
	 */
	async setModerators(section_id: number, character_ids: number[]): Promise<void> {
		// Delete existing
		await this.db
			.delete(board_section_moderators)
			.where(eq(board_section_moderators.section_id, section_id));

		if (character_ids.length === 0) {
			return;
		}

		const now = new Date();
		const values = character_ids.map(character_id => ({
			section_id,
			character_id,
			created_at: now
		}));

		await this.db.insert(board_section_moderators).values(values);
	}

	/**
	 * Add a single moderator to a section
	 */
	async addModerator(section_id: number, character_id: number): Promise<void> {
		const now = new Date();
		await this.db.insert(board_section_moderators).values({
			section_id,
			character_id,
			created_at: now
		});
	}

	/**
	 * Remove a single moderator from a section
	 */
	async removeModerator(section_id: number, character_id: number): Promise<void> {
		await this.db
			.delete(board_section_moderators)
			.where(
				and(
					eq(board_section_moderators.section_id, section_id),
					eq(board_section_moderators.character_id, character_id)
				)
			);
	}

	/**
	 * Get effective moderators for a section (own moderators + parent macrosection moderators)
	 * For macrosections, this is just their own moderators.
	 * For subsections, this is their own moderators plus the parent macrosection's moderators.
	 */
	async getEffectiveModerators(section_id: number): Promise<number[]> {
		const section = await this.findById(section_id);
		if (!section) {
			return [];
		}

		const own_moderators = await this.getModerators(section_id);

		if (section.type === BOARD_SECTION_TYPE.MACROSECTION || !section.parent_id) {
			return own_moderators;
		}

		// Subsection: merge with parent moderators
		const parent_moderators = await this.getModerators(section.parent_id);
		const merged = [...new Set([...own_moderators, ...parent_moderators])];

		return merged;
	}

	/**
	 * Get effective moderator character infos for a section (own + inherited from parent)
	 */
	async getEffectiveModeratorCharacters(section_id: number): Promise<BoardCharacterInfo[]> {
		const effective_ids = await this.getEffectiveModerators(section_id);
		return this.getBoardCharacterInfoByIds(effective_ids);
	}

	/**
	 * Get board-minimal character info (id, name, images, role) for a list of character IDs
	 */
	async getBoardCharacterInfoByIds(ids: number[]): Promise<BoardCharacterInfo[]> {
		if (ids.length === 0) {
			return [];
		}

		const rows = await this.db
			.select({
				id: characters.id,
				name: characters.name,
				profile_image: characters.profile_image,
				profile_thumbnail: characters.profile_thumbnail,
				role: characters.role
			})
			.from(characters)
			.where(inArray(characters.id, ids));

		return rows.map(r => ({
			id: r.id,
			name: r.name,
			profile_image: r.profile_image,
			profile_thumbnail: r.profile_thumbnail,
			role: r.role as BoardCharacterInfo['role']
		}));
	}

	/**
	 * Get a single character's name by ID (for board report context)
	 */
	async getBoardCharacterNameById(id: number): Promise<string | null> {
		const rows = await this.db
			.select({ name: characters.name })
			.from(characters)
			.where(eq(characters.id, id))
			.limit(1);

		return rows[0]?.name ?? null;
	}
}
