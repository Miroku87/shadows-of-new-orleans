// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { eq, ne, and, like, sql, desc, asc, inArray, type AnyColumn } from 'drizzle-orm';
import { database_connection } from '../connection';
import {
	characters,
	character_skills,
	character_skills_bonuses,
	character_items,
	character_abilities,
	abilities,
	ability_skills_modified,
	sessions,
	password_reset_requests,
	email_verification_tokens,
	email_verification_requests,
	character_presence,
	locations
} from '../schema';
import * as bcrypt from 'bcrypt';
import {
	mapCharacterSkills,
	mapCharacterItems,
	mapCharacterAbilities,
	groupAbilitiesByType,
	mapToPublicCharacter,
	mapToPrivateCharacter
} from '../mappers/character_mapper';
import type { PublicCharacter, PrivateCharacter, CharacterUpdateData, PublicCharacterWithLocation, PrivateCharacterWithLocation, CachedCharacter } from '$lib/types/character';
import { STATUS_DELETED } from '$lib/types/character';
import { INIT_SKILLS_VALUE } from '$config/character';
import { generateRandomPassword } from '$lib/utils/password';
import { PASSWORD_RESET_CONFIG } from '$lib/config/password_reset';
import { ROLE_ENGLISH_TO_ITALIAN_SEARCH, STATUS_ENGLISH_TO_ITALIAN_SEARCH } from '$lib/utils/character';
import {
	ACTIVITY_STATUS_ONLINE,
	ACTIVITY_STATUS_IDLE,
	ACTIVITY_STATUS_OFFLINE,
	type ActivityStatus
} from '$lib/config/chat_presence';

/**
 * Character repository for database operations
 */
export class CharacterRepository {
	private db: ReturnType<typeof database_connection.getDB>;

	constructor() {
		this.db = database_connection.getDB();
	}

	/**
	 * Get all characters with only id and name, ordered by name
	 */
	async getAllMinimal(): Promise<Array<{ id: number; name: string }>> {
		const rows = await this.db
			.select({ id: characters.id, name: characters.name })
			.from(characters)
			.where(ne(characters.status, STATUS_DELETED))
			.orderBy(asc(characters.name));
		return rows;
	}

	/**
	 * Get all characters with id, name and profile_thumbnail for caching
	 */
	async getAllCached(): Promise<CachedCharacter[]> {
		const rows = await this.db
			.select({
				id: characters.id,
				name: characters.name,
				profile_thumbnail: characters.profile_thumbnail,
				role: characters.role
			})
			.from(characters)
			.where(ne(characters.status, STATUS_DELETED))
			.orderBy(asc(characters.name));
		return rows;
	}

	/**
	 * Get character by ID with all related data (public view)
	 */
	async getPublicCharacterById(character_id: number): Promise<PublicCharacter | null> {
		// Get character data
		const character = await this.db.query.characters.findFirst({
			where: and(eq(characters.id, character_id), ne(characters.status, STATUS_DELETED))
		});

		if (!character) {
			return null;
		}

		// Get character skills separately
		const skills_data = await this.db
			.select()
			.from(character_skills)
			.where(eq(character_skills.character_id, character_id));

		// Get character skills bonuses separately
		const bonuses_data = await this.db
			.select()
			.from(character_skills_bonuses)
			.where(eq(character_skills_bonuses.character_id, character_id));

		// Get character items separately
		const items_data = await this.db
			.select()
			.from(character_items)
			.where(eq(character_items.character_id, character_id));

		// Get character abilities
		const character_abilities_data = await this.db
			.select({
				id: abilities.id,
				name: abilities.name,
				description: abilities.description,
				type: abilities.type,
				use_type: abilities.use_type,
				cost: abilities.cost,
				is_upgradable: abilities.is_upgradable,
				is_active: abilities.is_active,
				level: character_abilities.level
			})
			.from(character_abilities)
			.innerJoin(abilities, eq(character_abilities.ability_id, abilities.id))
			.where(and(
				eq(character_abilities.character_id, character_id),
				eq(abilities.is_active, true)
			));

		// Get skills_modified for character abilities
		const ability_ids = character_abilities_data.map(a => a.id);
		const skills_modified_data = ability_ids.length > 0
			? await this.db
				.select()
				.from(ability_skills_modified)
				.where(inArray(ability_skills_modified.ability_id, ability_ids))
			: [];

		const skills = mapCharacterSkills(skills_data, bonuses_data);
		const items = mapCharacterItems(items_data);
		const abilities_list = mapCharacterAbilities(character_abilities_data, skills_modified_data);
		const grouped_abilities = groupAbilitiesByType(abilities_list);

		return mapToPublicCharacter(character, skills, grouped_abilities, items);
	}

	/**
	 * Get character by ID with all related data (private view)
	 */
	async getPrivateCharacterById(character_id: number): Promise<PrivateCharacter | null> {
		// Get character data
		const character = await this.db.query.characters.findFirst({
			where: and(eq(characters.id, character_id), ne(characters.status, STATUS_DELETED))
		});

		if (!character) {
			return null;
		}

		// Get character skills separately
		const skills_data = await this.db
			.select()
			.from(character_skills)
			.where(eq(character_skills.character_id, character_id));

		// Get character skills bonuses separately
		const bonuses_data = await this.db
			.select()
			.from(character_skills_bonuses)
			.where(eq(character_skills_bonuses.character_id, character_id));

		// Get character items separately
		const items_data = await this.db
			.select()
			.from(character_items)
			.where(eq(character_items.character_id, character_id));

		// Get character abilities
		const character_abilities_data = await this.db
			.select({
				id: abilities.id,
				name: abilities.name,
				description: abilities.description,
				type: abilities.type,
				use_type: abilities.use_type,
				cost: abilities.cost,
				is_upgradable: abilities.is_upgradable,
				is_active: abilities.is_active,
				level: character_abilities.level
			})
			.from(character_abilities)
			.innerJoin(abilities, eq(character_abilities.ability_id, abilities.id))
			.where(and(
				eq(character_abilities.character_id, character_id),
				eq(abilities.is_active, true)
			));

		// Get skills_modified for character abilities
		const ability_ids = character_abilities_data.map(a => a.id);
		const skills_modified_data = ability_ids.length > 0
			? await this.db
				.select()
				.from(ability_skills_modified)
				.where(inArray(ability_skills_modified.ability_id, ability_ids))
			: [];

		const skills = mapCharacterSkills(skills_data, bonuses_data);
		const items = mapCharacterItems(items_data);
		const abilities_list = mapCharacterAbilities(character_abilities_data, skills_modified_data);
		const grouped_abilities = groupAbilitiesByType(abilities_list);

		return mapToPrivateCharacter(character, skills, grouped_abilities, items);
	}

	/**
	 * Get character by name
	 */
	async getCharacterByName(name: string): Promise<PrivateCharacter | null> {
		// Get character data
		const character = await this.db.query.characters.findFirst({
			where: and(eq(characters.name, name), ne(characters.status, STATUS_DELETED))
		});

		if (!character) {
			return null;
		}

		// Get character skills separately
		const skills_data = await this.db
			.select()
			.from(character_skills)
			.where(eq(character_skills.character_id, character.id));

		// Get character skills bonuses separately
		const bonuses_data = await this.db
			.select()
			.from(character_skills_bonuses)
			.where(eq(character_skills_bonuses.character_id, character.id));

		// Get character items separately
		const items_data = await this.db
			.select()
			.from(character_items)
			.where(eq(character_items.character_id, character.id));

		// Get character abilities
		const character_abilities_data = await this.db
			.select({
				id: abilities.id,
				name: abilities.name,
				description: abilities.description,
				type: abilities.type,
				use_type: abilities.use_type,
				cost: abilities.cost,
				is_upgradable: abilities.is_upgradable,
				is_active: abilities.is_active,
				level: character_abilities.level
			})
			.from(character_abilities)
			.innerJoin(abilities, eq(character_abilities.ability_id, abilities.id))
			.where(and(
				eq(character_abilities.character_id, character.id),
				eq(abilities.is_active, true)
			));

		// Get skills_modified for character abilities
		const ability_ids = character_abilities_data.map(a => a.id);
		const skills_modified_data = ability_ids.length > 0
			? await this.db
				.select()
				.from(ability_skills_modified)
				.where(inArray(ability_skills_modified.ability_id, ability_ids))
			: [];

		const skills = mapCharacterSkills(skills_data, bonuses_data);
		const items = mapCharacterItems(items_data);
		const abilities_list = mapCharacterAbilities(character_abilities_data, skills_modified_data);
		const grouped_abilities = groupAbilitiesByType(abilities_list);

		return mapToPrivateCharacter(character, skills, grouped_abilities, items);
	}

	/**
	 * Get character by email
	 */
	async getCharacterByEmail(email: string): Promise<PrivateCharacter | null> {
		// Get character data
		const character = await this.db.query.characters.findFirst({
			where: and(eq(characters.email, email), ne(characters.status, STATUS_DELETED))
		});

		if (!character) {
			return null;
		}

		// Get character skills separately
		const skills_data = await this.db
			.select()
			.from(character_skills)
			.where(eq(character_skills.character_id, character.id));

		// Get character skills bonuses separately
		const bonuses_data = await this.db
			.select()
			.from(character_skills_bonuses)
			.where(eq(character_skills_bonuses.character_id, character.id));

		// Get character items separately
		const items_data = await this.db
			.select()
			.from(character_items)
			.where(eq(character_items.character_id, character.id));

		// Get character abilities
		const character_abilities_data = await this.db
			.select({
				id: abilities.id,
				name: abilities.name,
				description: abilities.description,
				type: abilities.type,
				use_type: abilities.use_type,
				cost: abilities.cost,
				is_upgradable: abilities.is_upgradable,
				is_active: abilities.is_active,
				level: character_abilities.level
			})
			.from(character_abilities)
			.innerJoin(abilities, eq(character_abilities.ability_id, abilities.id))
			.where(and(
				eq(character_abilities.character_id, character.id),
				eq(abilities.is_active, true)
			));

		// Get skills_modified for character abilities
		const ability_ids = character_abilities_data.map(a => a.id);
		const skills_modified_data = ability_ids.length > 0
			? await this.db
				.select()
				.from(ability_skills_modified)
				.where(inArray(ability_skills_modified.ability_id, ability_ids))
			: [];

		const skills = mapCharacterSkills(skills_data, bonuses_data);
		const items = mapCharacterItems(items_data);
		const abilities_list = mapCharacterAbilities(character_abilities_data, skills_modified_data);
		const grouped_abilities = groupAbilitiesByType(abilities_list);

		return mapToPrivateCharacter(character, skills, grouped_abilities, items);
	}

	/**
	 * Get character authentication data by email - for login purposes only
	 */
	async getCharacterForAuth(email: string): Promise<{ id: number; email: string; password: string; role: 'admin' | 'player' | 'master'; status: string } | null> {
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.email, email),
			columns: {
				id: true,
				email: true,
				password: true,
				role: true,
				status: true
			}
		});

		return character || null;
	}

	/**
	 * Get all characters with pagination and filtering
	 */
	async getCharacters(options: {
		private?: boolean;
		limit?: number;
		offset?: number;
		race?: string;
		approved_only?: boolean;
		search?: string;
		order_by?: 'name' | 'experience' | 'created_at';
		order_direction?: 'asc' | 'desc';
	} = {}): Promise<PublicCharacter[] | PrivateCharacter[]> {
		const {
			private: privateInfo = false,
			limit = 50,
			offset = 0,
			race,
			approved_only = false,
			search,
			order_by = 'name',
			order_direction = 'asc'
		} = options;

		// Build where conditions
		const conditions = [];
		conditions.push(ne(characters.status, STATUS_DELETED));
		if (race) {
			conditions.push(eq(characters.race, race as any));
		}
		if (approved_only) {
			conditions.push(eq(characters.status, 'approved'));
		}
		if (search) {
			conditions.push(like(characters.name, `%${search}%`));
		}

		// Build order by - only allow specific columns for ordering
		const valid_order_columns = {
			id: characters.id,
			name: characters.name,
			email: characters.email,
			race: characters.race,
			experience: characters.experience,
			created_at: characters.created_at,
			updated_at: characters.updated_at
		};
		const order_column = valid_order_columns[order_by as keyof typeof valid_order_columns] || characters.name;
		const order_fn = order_direction === 'desc' ? desc : asc;

		const characters_resp = await this.db.query.characters.findMany({
			where: conditions.length > 0 ? and(...conditions) : undefined,
			limit,
			offset,
			orderBy: order_fn(order_column)
		});

		const characters_list: (PublicCharacter | PrivateCharacter)[] = [];

		for (const character of characters_resp) {
			// Get character stats separately
			const skills_data = await this.db
				.select()
				.from(character_skills)
				.where(eq(character_skills.character_id, character.id));

			// Get character skill bonuses separately
			const bonuses_data = await this.db
				.select()
				.from(character_skills_bonuses)
				.where(eq(character_skills_bonuses.character_id, character.id));

			// Get character items separately
			const items_data = await this.db
				.select()
				.from(character_items)
				.where(eq(character_items.character_id, character.id));

			// Get character abilities for each character (only active abilities)
			const character_abilities_data = await this.db
				.select({
					id: abilities.id,
					name: abilities.name,
					description: abilities.description,
					type: abilities.type,
					use_type: abilities.use_type,
					cost: abilities.cost,
					is_upgradable: abilities.is_upgradable,
					is_active: abilities.is_active,
					level: character_abilities.level
				})
				.from(character_abilities)
				.innerJoin(abilities, eq(character_abilities.ability_id, abilities.id))
				.where(and(
					eq(character_abilities.character_id, character.id),
					eq(abilities.is_active, true)
				));

			// Get skills_modified for character abilities
			const ability_ids = character_abilities_data.map(a => a.id);
			const skills_modified_data = ability_ids.length > 0
				? await this.db
					.select()
					.from(ability_skills_modified)
					.where(inArray(ability_skills_modified.ability_id, ability_ids))
				: [];

			const skills = mapCharacterSkills(skills_data, bonuses_data);
			const items = mapCharacterItems(items_data);
			const abilities_list = mapCharacterAbilities(character_abilities_data, skills_modified_data);
			const grouped_abilities = groupAbilitiesByType(abilities_list);

			if (!privateInfo)
				characters_list.push(mapToPublicCharacter(character, skills, grouped_abilities, items));
			else
				characters_list.push(mapToPrivateCharacter(character, skills, grouped_abilities, items));
		}

		if (!privateInfo)
			return characters_list as PublicCharacter[];

		return characters_list as PrivateCharacter[];
	}

	/**
	 * Helper function to build a SQL CASE expression for translating enum values
	 */
	private buildCaseWhen(field: AnyColumn, translations: Record<string, string>) {
		const when_clauses = Object.entries(translations).map(([english_value, italian_value]) =>
			sql`WHEN ${english_value} THEN ${italian_value}`
		);

		return sql`CASE ${field} ${sql.join(when_clauses, sql` `)} ELSE ${field} END`;
	}

	/**
	 * Get characters with pagination, filtering, sorting and total count
	 */
	async getCharactersPaginated(options: {
		private?: boolean;
		limit?: number;
		offset?: number;
		race?: string;
		approved_only?: boolean;
		search?: string;
		order_by?: 'name' | 'race' | 'sub_race' | 'role' | 'status' | 'available_to_play' | 'location_name' | 'is_online';
		order_direction?: 'asc' | 'desc';
		character_activity_statuses?: Map<number, ActivityStatus>;
	} = {}): Promise<{ characters: PublicCharacterWithLocation[] | PrivateCharacterWithLocation[]; total_count: number }> {
		const {
			private: privateInfo = false,
			limit = 20,
			offset = 0,
			race,
			approved_only = false,
			search,
			order_by = 'name',
			order_direction = 'asc',
			character_activity_statuses
		} = options;

		// Build where conditions for search (multiple fields)
		const conditions = [];
		conditions.push(ne(characters.status, STATUS_DELETED));
		if (race) {
			conditions.push(eq(characters.race, race as any));
		}
		if (approved_only) {
			conditions.push(eq(characters.status, 'approved'));
		}

		// Enhanced search: search across multiple fields with Italian translations
		if (search) {
			const search_term = `%${search}%`;

			// Build CASE expressions for translating enum fields to Italian
			const role_translated = this.buildCaseWhen(characters.role, ROLE_ENGLISH_TO_ITALIAN_SEARCH);
			const status_translated = this.buildCaseWhen(characters.status, STATUS_ENGLISH_TO_ITALIAN_SEARCH);

			conditions.push(
				sql`(
					LOWER(${characters.name}) LIKE LOWER(${search_term}) OR
					LOWER(${characters.race}) LIKE LOWER(${search_term}) OR
					LOWER(${characters.sub_race}) LIKE LOWER(${search_term}) OR
					LOWER(${role_translated}) LIKE LOWER(${search_term}) OR
					LOWER(${status_translated}) LIKE LOWER(${search_term})
				)`
			);
		}

		// Build order by - support all sortable columns including booleans
		const valid_order_columns = {
			name: characters.name,
			race: characters.race,
			sub_race: characters.sub_race,
			role: characters.role,
			status: characters.status,
			available_to_play: characters.available_to_play
		};

		const order_column = valid_order_columns[order_by as keyof typeof valid_order_columns] || characters.name;

		// Build orderBy array with secondary sort by name for stable ordering
		let order_by_clauses;
		if (order_by === 'available_to_play') {
			// For boolean columns, order true first (DESC), then false, then by name
			const primary_order = order_direction === 'desc' ? asc(order_column) : desc(order_column);
			order_by_clauses = [primary_order, asc(characters.name)];
		} else if (order_by === 'name') {
			// For name, only sort by name (no secondary needed)
			const primary_order = order_direction === 'desc' ? desc(order_column) : asc(order_column);
			order_by_clauses = [primary_order];
		} else {
			// For other columns, add name as secondary sort
			const primary_order = order_direction === 'desc' ? desc(order_column) : asc(order_column);
			order_by_clauses = [primary_order, asc(characters.name)];
		}

		// Get total count
		const count_result = await this.db
			.select({ count: sql<number>`count(*)` })
			.from(characters)
			.where(conditions.length > 0 ? and(...conditions) : undefined);

		const total_count = Number(count_result[0]?.count || 0);

		// Get paginated characters
		let characters_resp;

		if (order_by === 'location_name') {
			// Special handling for location ordering
			// Step 1: Get ALL characters matching filters (without pagination)
			const all_characters = await this.db.query.characters.findMany({
				where: conditions.length > 0 ? and(...conditions) : undefined
			});

			// Step 2: Get location for all characters
			const all_character_ids = all_characters.map(c => c.id);
			const locations_map = await this.getCharacterLocations(all_character_ids);

			// Step 3: Sort in memory with location data
			const sorted_characters = all_characters.sort((a, b) => {
				const location_a = locations_map.get(a.id)?.location_name || null;
				const location_b = locations_map.get(b.id)?.location_name || null;

				// Handle null values (N.D.) - always put them last
				if (location_a === null && location_b === null) {
					// Both null - sort by name as secondary criterion
					return a.name.localeCompare(b.name, 'it');
				}
				if (location_a === null) return 1;  // a goes last
				if (location_b === null) return -1; // b goes last

				// Compare location names
				const comparison = location_a.localeCompare(location_b, 'it');

				// If locations are the same, sort by name as secondary criterion
				if (comparison === 0) {
					return a.name.localeCompare(b.name, 'it');
				}

				return order_direction === 'desc' ? -comparison : comparison;
			});

			// Step 4: Apply pagination
			characters_resp = sorted_characters.slice(offset, offset + limit);
		} else if (order_by === 'is_online') {
			// Special handling for activity status ordering (online > idle > offline)
			const status_priority: Record<string, number> = {
				[ACTIVITY_STATUS_ONLINE]: 0,
				[ACTIVITY_STATUS_IDLE]: 1,
				[ACTIVITY_STATUS_OFFLINE]: 2
			};

			// Step 1: Get ALL characters matching filters (without pagination)
			const all_characters = await this.db.query.characters.findMany({
				where: conditions.length > 0 ? and(...conditions) : undefined
			});

			// Step 2: Sort in memory by activity status
			const sorted_characters = all_characters.sort((a, b) => {
				const a_status = character_activity_statuses?.get(a.id) || ACTIVITY_STATUS_OFFLINE;
				const b_status = character_activity_statuses?.get(b.id) || ACTIVITY_STATUS_OFFLINE;
				const comparison = status_priority[a_status] - status_priority[b_status];

				// If same status, sort by name as secondary criterion
				if (comparison === 0) {
					return a.name.localeCompare(b.name, 'it');
				}

				return order_direction === 'desc' ? -comparison : comparison;
			});

			// Step 3: Apply pagination
			characters_resp = sorted_characters.slice(offset, offset + limit);
		} else {
			// Standard ordering using Drizzle query builder
			characters_resp = await this.db.query.characters.findMany({
				where: conditions.length > 0 ? and(...conditions) : undefined,
				limit,
				offset,
				orderBy: order_by_clauses
			});
		}

		const characters_list: (PublicCharacter | PrivateCharacter)[] = [];

		for (const character of characters_resp) {
			// Get character skills separately
			const skills_data = await this.db
				.select()
				.from(character_skills)
				.where(eq(character_skills.character_id, character.id));

			// Get character skill bonuses separately
			const bonuses_data = await this.db
				.select()
				.from(character_skills_bonuses)
				.where(eq(character_skills_bonuses.character_id, character.id));

			// Get character items separately
			const items_data = await this.db
				.select()
				.from(character_items)
				.where(eq(character_items.character_id, character.id));

			// Get character abilities for each character (only active abilities)
			const character_abilities_data = await this.db
				.select({
					id: abilities.id,
					name: abilities.name,
					description: abilities.description,
					type: abilities.type,
					use_type: abilities.use_type,
					cost: abilities.cost,
					is_upgradable: abilities.is_upgradable,
					is_active: abilities.is_active,
					level: character_abilities.level
				})
				.from(character_abilities)
				.innerJoin(abilities, eq(character_abilities.ability_id, abilities.id))
				.where(and(
					eq(character_abilities.character_id, character.id),
					eq(abilities.is_active, true)
				));

			// Get skills_modified for character abilities
			const ability_ids = character_abilities_data.map(a => a.id);
			const skills_modified_data = ability_ids.length > 0
				? await this.db
					.select()
					.from(ability_skills_modified)
					.where(inArray(ability_skills_modified.ability_id, ability_ids))
				: [];

			const skills = mapCharacterSkills(skills_data, bonuses_data);
			const items = mapCharacterItems(items_data);
			const abilities_list = mapCharacterAbilities(character_abilities_data, skills_modified_data);
			const grouped_abilities = groupAbilitiesByType(abilities_list);

			if (!privateInfo)
				characters_list.push(mapToPublicCharacter(character, skills, grouped_abilities, items));
			else
				characters_list.push(mapToPrivateCharacter(character, skills, grouped_abilities, items));
		}

		// Fetch location data for all characters
		const character_ids = characters_resp.map(c => c.id);
		const locations_map = await this.getCharacterLocations(character_ids);

		// Attach location data to each character
		const characters_with_locations = characters_list.map(character => ({
			...character,
			current_location: locations_map.get(character.id) || null
		}));

		const result_characters = privateInfo ?
			characters_with_locations as PrivateCharacterWithLocation[] :
			characters_with_locations as PublicCharacterWithLocation[];

		return {
			characters: result_characters,
			total_count
		};
	}

	/**
	 * Get current location for multiple characters efficiently
	 * For each character, returns the location with most recent activity
	 */
	async getCharacterLocations(character_ids: number[]): Promise<Map<number, { location_id: number; location_name: string; last_activity_at: Date }>> {
		if (character_ids.length === 0) {
			return new Map();
		}

		// MariaDB-compatible query: get most recent presence per character
		const results = await this.db
			.select({
				character_id: character_presence.character_id,
				location_id: locations.id,
				location_name: locations.name,
				last_activity_at: character_presence.last_activity_at
			})
			.from(character_presence)
			.innerJoin(locations, eq(character_presence.location_id, locations.id))
			.where(
				and(
					inArray(character_presence.character_id, character_ids),
					// Subquery: only get the most recent presence per character
					sql`(${character_presence.character_id}, ${character_presence.last_activity_at}) IN (
						SELECT cp2.character_id, MAX(cp2.last_activity_at)
						FROM character_presence cp2
						WHERE cp2.character_id IN (${sql.join(character_ids.map(id => sql`${id}`), sql`, `)})
						GROUP BY cp2.character_id
					)`
				)
			);

		const location_map = new Map();
		for (const row of results) {
			location_map.set(row.character_id, {
				location_id: row.location_id,
				location_name: row.location_name,
				last_activity_at: row.last_activity_at
			});
		}

		return location_map;
	}

	/**
	 * Get IDs of all characters with active sessions
	 */
	async getOnlineCharacterIds(): Promise<Set<number>> {
		const results = await this.db
			.select({ character_id: sessions.userId })
			.from(sessions)
			.where(sql`${sessions.expiresAt} > NOW()`);

		return new Set(results.map(r => r.character_id));
	}

	/**
	 * Get activity status for all characters based on heartbeat timestamps.
	 * All threshold comparisons are done in SQL to avoid timezone offset issues.
	 */
	async getCharacterActivityStatuses(
		idle_threshold_minutes: number,
		offline_threshold_minutes: number
	): Promise<Map<number, ActivityStatus>> {
		const results = await this.db
			.select({
				id: characters.id,
				is_online: sql<number>`CASE WHEN ${characters.last_active_at} > DATE_SUB(NOW(), INTERVAL ${idle_threshold_minutes} MINUTE) THEN 1 ELSE 0 END`
			})
			.from(characters)
			.where(
				sql`${characters.last_seen_at} > DATE_SUB(NOW(), INTERVAL ${offline_threshold_minutes} MINUTE)`
			);

		const status_map = new Map<number, ActivityStatus>();

		for (const row of results) {
			status_map.set(row.id, row.is_online ? ACTIVITY_STATUS_ONLINE : ACTIVITY_STATUS_IDLE);
		}

		return status_map;
	}

	/**
	 * Update heartbeat timestamps for a character.
	 * Uses SQL NOW() to avoid Node.js/MariaDB timezone mismatch.
	 */
	async updateHeartbeat(character_id: number, is_active: boolean): Promise<void> {
		if (is_active) {
			await this.db
				.update(characters)
				.set({ last_seen_at: sql`NOW()`, last_active_at: sql`NOW()` })
				.where(eq(characters.id, character_id));
		} else {
			await this.db
				.update(characters)
				.set({ last_seen_at: sql`NOW()` })
				.where(eq(characters.id, character_id));
		}
	}

	/**
	 * Clear heartbeat data to immediately mark a character as offline
	 */
	async clearHeartbeat(character_id: number): Promise<void> {
		await this.db
			.update(characters)
			.set({ last_seen_at: sql`DATE_SUB(NOW(), INTERVAL 1 HOUR)` })
			.where(eq(characters.id, character_id));
	}

	/**
	 * Update character last login
	 */
	async updateLastLogin(character_id: number, last_login_at: Date): Promise<void> {
		if (last_login_at > new Date()) throw new Error("date must be in the past")

		const character = await this.db.query.characters.findFirst({
			where: eq(characters.id, character_id)
		});

		if (!character) throw new Error("character not found");

		await this.db
			.update(characters)
			.set({ last_login_at })
			.where(eq(characters.id, character_id));
	}

	/**
	 * Add experience points to a character
	 */
	async addExperience(character_id: number, amount: number): Promise<number> {
		if (amount <= 0) {
			throw new Error('Experience amount must be positive');
		}

		const character = await this.db.query.characters.findFirst({
			where: eq(characters.id, character_id),
			columns: { id: true, experience: true }
		});

		if (!character) {
			throw new Error('Character not found');
		}

		const new_experience = (character.experience || 0) + amount;

		await this.db
			.update(characters)
			.set({
				experience: new_experience,
				updated_at: new Date()
			})
			.where(eq(characters.id, character_id));

		return new_experience;
	}

	/**
	 * Count total characters (for pagination)
	 */
	async countCharacters(race?: string, approved_only?: boolean, search?: string): Promise<number> {
		const conditions = [];
		conditions.push(ne(characters.status, STATUS_DELETED));
		if (race) {
			conditions.push(eq(characters.race, race as any));
		}
		if (approved_only) {
			conditions.push(eq(characters.status, 'approved'));
		}
		if (search) {
			conditions.push(like(characters.name, `%${search}%`));
		}

		const result = await this.db
			.select({ count: sql<number>`count(*)` })
			.from(characters)
			.where(conditions.length > 0 ? and(...conditions) : undefined);

		return result[0]?.count || 0;
	}

	/**
	 * Check if character name exists
	 */
	async characterNameExists(name: string): Promise<boolean> {
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.name, name),
			columns: { id: true }
		});

		return character !== undefined;
	}

	/**
	 * Check if character email exists
	 */
	async characterEmailExists(email: string): Promise<boolean> {
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.email, email),
			columns: { id: true }
		});

		return character !== undefined;
	}

	/**
	 * Create a new character with basic information
	 */
	async createCharacter(data: {
		email: string;
		password: string;
		name: string;
		email_verified?: number;
	}): Promise<number> {
		const { email, password, name, email_verified = 0 } = data;

		// Validate input
		if (await this.characterEmailExists(email)) {
			throw new Error('Email already exists');
		}

		if (await this.characterNameExists(name)) {
			throw new Error('Character name already exists');
		}

		// Hash password
		const hashed_password = await bcrypt.hash(password, 10);

		// Start transaction
		return await this.db.transaction(async (tx) => {
			// Insert character
			const now = new Date();
			const race = 'umano';
			const result = await tx.insert(characters).values({
				name,
				email,
				password: hashed_password,
				role: 'player',
				networth: 'borghese',
				race,
				real_age: 25,
				status: 'draft',
				experience: 0,
				email_verified,
				created_at: now,
				updated_at: now
			});

			const character_id = Number(result[0].insertId);

			// Insert default stats using initial values from configuration
			const init_skills = INIT_SKILLS_VALUE[race];
			const default_skills = [
				{ character_id, skill_name: 'strength', value: init_skills.strength },
				{ character_id, skill_name: 'dexterity', value: init_skills.dexterity },
				{ character_id, skill_name: 'constitution', value: init_skills.constitution },
				{ character_id, skill_name: 'intelligence', value: init_skills.intelligence },
				{ character_id, skill_name: 'temperament', value: init_skills.temperament },
				{ character_id, skill_name: 'charisma', value: init_skills.charisma },
				{ character_id, skill_name: 'spark', value: init_skills.spark }
			];

			await tx.insert(character_skills).values(default_skills);

			return character_id;
		});
	}

	/**
	 * Delete a character and all related data
	 */
	async deleteCharacter(character_id: number): Promise<void> {
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.id, character_id),
			columns: { id: true }
		});

		if (!character) {
			throw new Error('Character not found');
		}

		// Delete character (cascade will handle related data)
		await this.db.delete(characters).where(eq(characters.id, character_id));
	}

	/**
	 * Update character data 
	 */
	async updateCharacter(
		character_id: number,
		data: CharacterUpdateData
	): Promise<void> {
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.id, character_id),
			columns: { id: true }
		});

		if (!character) {
			throw new Error('Character not found');
		}

		const update_data: any = {
			updated_at: new Date()
		};

		if (data.name !== undefined) update_data.name = data.name;
		if (data.email !== undefined) update_data.email = data.email;
		if (data.role !== undefined) update_data.role = data.role;
		if (data.race !== undefined) update_data.race = data.race;
		if (data.sub_race !== undefined) update_data.sub_race = data.sub_race;
		if (data.profile_image !== undefined) update_data.profile_image = data.profile_image;
		if (data.profile_thumbnail !== undefined) update_data.profile_thumbnail = data.profile_thumbnail;
		if (data.hair_color !== undefined) update_data.hair_color = data.hair_color;
		if (data.eyes_color !== undefined) update_data.eyes_color = data.eyes_color;
		if (data.height !== undefined) update_data.height = data.height;
		if (data.real_age !== undefined) update_data.real_age = data.real_age;
		if (data.apparent_age !== undefined) update_data.apparent_age = data.apparent_age;
		if (data.networth !== undefined) update_data.networth = data.networth;
		if (data.public_background !== undefined) update_data.public_background = data.public_background;
		if (data.private_background !== undefined) update_data.private_background = data.private_background;
		if (data.public_master_notes !== undefined) update_data.public_master_notes = data.public_master_notes;
		if (data.private_master_notes !== undefined) update_data.private_master_notes = data.private_master_notes;
		if (data.experience !== undefined) update_data.experience = data.experience;
		if (data.status !== undefined) update_data.status = data.status;
		if (data.last_xp_spent_at !== undefined) update_data.last_xp_spent_at = data.last_xp_spent_at;
		if (data.updated_at !== undefined) update_data.updated_at = data.updated_at;

		await this.db.update(characters).set(update_data).where(eq(characters.id, character_id));
	}

	/**
	 * Update all character stats
	 */
	async updateCharacterStats(character_id: number, stats: Record<string, number>): Promise<void> {
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.id, character_id),
			columns: { id: true }
		});

		if (!character) {
			throw new Error('Character not found');
		}

		await this.db.transaction(async (tx) => {
			for (const [skill_name, value] of Object.entries(stats)) {
				await tx
					.update(character_skills)
					.set({ value })
					.where(and(eq(character_skills.character_id, character_id), eq(character_skills.skill_name, skill_name)));
			}
		});
	}

	/**
	 * Sync character abilities - removes all existing and adds new ones
	 */
	async syncCharacterAbilities(
		character_id: number,
		abilities_data: Array<{ ability_id: number; level?: number }>
	): Promise<void> {
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.id, character_id),
			columns: { id: true }
		});

		if (!character) {
			throw new Error('Character not found');
		}

		await this.db.transaction(async (tx) => {
			// Delete all existing abilities
			await tx.delete(character_abilities).where(eq(character_abilities.character_id, character_id));

			// Insert new abilities
			if (abilities_data.length > 0) {
				await tx.insert(character_abilities).values(
					abilities_data.map((ability) => ({
						character_id,
						ability_id: ability.ability_id,
						level: ability.level || 1,
						acquired_at: new Date()
					}))
				);
			}
		});
	}

	/**
	 * Update or delete character skill bonuses
	 * Handles zero-removal logic: deletes record if bonus becomes 0
	 */
	async updateCharacterSkillBonuses(
		character_id: number,
		bonuses: Record<string, number>
	): Promise<void> {
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.id, character_id),
			columns: { id: true }
		});

		if (!character) {
			throw new Error('Character not found');
		}

		await this.db.transaction(async (tx) => {
			for (const [skill_name, bonus] of Object.entries(bonuses)) {
				// Get existing bonus record
				const existing = await tx
					.select()
					.from(character_skills_bonuses)
					.where(
						and(
							eq(character_skills_bonuses.character_id, character_id),
							eq(character_skills_bonuses.skill_name, skill_name)
						)
					)
					.limit(1);

				if (bonus === 0) {
					// Delete record if bonus is zero
					if (existing.length > 0) {
						await tx
							.delete(character_skills_bonuses)
							.where(
								and(
									eq(character_skills_bonuses.character_id, character_id),
									eq(character_skills_bonuses.skill_name, skill_name)
								)
							);
					}
				} else {
					// Insert or update
					if (existing.length > 0) {
						// Update existing
						await tx
							.update(character_skills_bonuses)
							.set({ bonus })
							.where(
								and(
									eq(character_skills_bonuses.character_id, character_id),
									eq(character_skills_bonuses.skill_name, skill_name)
								)
							);
					} else {
						// Insert new
						await tx.insert(character_skills_bonuses).values({
							character_id,
							skill_name,
							bonus
						});
					}
				}
			}
		});
	}

	/**
	 * Changes the status of a character to approved or draft
	 */
	async setCharacterApproval(
		character_id: number,
		action: 'approve' | 'disapprove',
	): Promise<PrivateCharacter | null> {
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.id, character_id),
			columns: { id: true }
		});

		if (!character) {
			throw new Error('Character not found');
		}

		const update_data: any = {
			updated_at: new Date()
		};

		switch (action) {
			case 'approve':
				update_data.status = 'approved';
				break;
			case 'disapprove':
				update_data.status = 'draft';
				break;
			default:
				throw new Error('Invalid action');
		}

		await this.db.update(characters).set(update_data).where(eq(characters.id, character_id));
		return await this.getPrivateCharacterById(character_id);
	}

	/**
	 * Changes the availability to play of a character 
	 */
	async setCharacterAvailability(
		character_id: number,
		available: boolean,
	): Promise<PrivateCharacter | null> {
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.id, character_id),
			columns: { id: true }
		});

		if (!character) {
			throw new Error('Character not found');
		}

		const update_data: any = {
			updated_at: new Date(),
			available_to_play: available
		};

		await this.db.update(characters).set(update_data).where(eq(characters.id, character_id));
		return await this.getPrivateCharacterById(character_id);
	}

	/**
	 * Sets status back to draft
	 */
	async restoreDraft(
		character_id: number
	): Promise<PrivateCharacter | null> {
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.id, character_id),
			columns: { id: true }
		});

		if (!character) {
			throw new Error('Character not found');
		}

		const update_data: any = {
			updated_at: new Date(),
			status: 'draft'
		};

		await this.db.update(characters).set(update_data).where(eq(characters.id, character_id));
		return await this.getPrivateCharacterById(character_id);
	}

	/**
	 * Update character password
	 */
	async updatePassword(character_id: number, new_password: string): Promise<void> {
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.id, character_id),
			columns: { id: true }
		});

		if (!character) {
			throw new Error('Character not found');
		}

		const hashed_password = await bcrypt.hash(new_password, 10);

		await this.db
			.update(characters)
			.set({
				password: hashed_password,
				updated_at: new Date()
			})
			.where(eq(characters.id, character_id));
	}

	/**
	 * Verify if provided password matches character's current password
	 */
	async verifyPassword(character_id: number, password: string): Promise<boolean> {
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.id, character_id),
			columns: { id: true, password: true }
		});

		if (!character) {
			throw new Error('Character not found');
		}

		return await bcrypt.compare(password, character.password);
	}

	/**
	 * Invalidate all sessions for a character except the current one
	 */
	async invalidateOtherSessions(character_id: number, current_session_id: string): Promise<number> {
		const result = await this.db
			.delete(sessions)
			.where(
				and(
					eq(sessions.userId, character_id),
					sql`${sessions.id} != ${current_session_id}`
				)
			);

		return result[0]?.affectedRows || 0;
	}

	/**
	 * Invalidate ALL sessions for a character (used after password reset)
	 */
	async invalidateAllSessions(character_id: number): Promise<number> {
		const result = await this.db
			.delete(sessions)
			.where(eq(sessions.userId, character_id));

		return result[0]?.affectedRows || 0;
	}

	/**
	 * Check if email has exceeded password reset rate limit (max 3 requests per 15 minutes)
	 * @param email - The email to check
	 * @returns true if under limit (can proceed), false if rate limit exceeded
	 */
	async checkPasswordResetRateLimit(email: string): Promise<boolean> {
		const window_minutes = PASSWORD_RESET_CONFIG.RATE_LIMIT_WINDOW_MINUTES;
		const max_requests = PASSWORD_RESET_CONFIG.RATE_LIMIT_MAX_REQUESTS;

		const requests = await this.db
			.select({ count: sql<number>`COUNT(*)` })
			.from(password_reset_requests)
			.where(
				and(
					eq(password_reset_requests.email, email),
					sql`${password_reset_requests.requested_at} > DATE_SUB(NOW(), INTERVAL ${window_minutes} MINUTE)`
				)
			);

		const count = requests[0]?.count || 0;
		return count < max_requests;
	}

	/**
	 * Log a password reset request for rate limiting tracking
	 * @param email - The email making the request
	 * @param ip_address - Optional IP address for audit trail
	 */
	async logPasswordResetRequest(email: string, ip_address?: string): Promise<void> {
		await this.db.insert(password_reset_requests).values({
			email,
			ip_address: ip_address || null
		});
	}

	/**
	 * Reset password for a user and return the new plain text password
	 * @param email - The email of the user
	 * @returns The new plain text password if email exists, null otherwise
	 */
	async resetPasswordWithRandom(email: string): Promise<string | null> {
		const user = await this.getCharacterForAuth(email);

		if (!user) {
			return null;
		}

		const new_password = generateRandomPassword(
			PASSWORD_RESET_CONFIG.GENERATED_PASSWORD_LENGTH,
			PASSWORD_RESET_CONFIG.GENERATED_PASSWORD_CHARSET
		);

		await this.updatePassword(user.id, new_password);

		await this.invalidateAllSessions(user.id);

		return new_password;
	}

	/**
	 * Creates a verification token for a character
	 * @param character_id - The character ID
	 * @returns The unhashed token to send via email
	 */
	async createVerificationToken(character_id: number): Promise<string> {
		// Generate a random token
		const crypto = await import('crypto');
		const token_bytes = crypto.randomBytes(32);
		const token = token_bytes.toString('hex');

		// Hash the token before storing
		const hashed_token = await bcrypt.hash(token, 10);

		// Generate UUID for id
		const id = crypto.randomUUID();

		// Delete any existing tokens for this character
		await this.db.delete(email_verification_tokens).where(eq(email_verification_tokens.character_id, character_id));

		// Store the hashed token
		await this.db.insert(email_verification_tokens).values({
			id,
			character_id,
			token: hashed_token
		});

		// Return the unhashed token for the email
		return token;
	}

	/**
	 * Verifies an email using the provided token
	 * @param token - The verification token from the email
	 * @returns true if verification successful, false otherwise
	 */
	async verifyEmail(token: string): Promise<boolean> {
		// Get all tokens (we need to check each one since they're hashed)
		const all_tokens = await this.db.select().from(email_verification_tokens);

		// Find the matching token by comparing hashes
		let matched_token = null;
		for (const db_token of all_tokens) {
			const is_match = await bcrypt.compare(token, db_token.token);
			if (is_match) {
				matched_token = db_token;
				break;
			}
		}

		if (!matched_token) {
			return false;
		}

		// Update character's email_verified status
		await this.db
			.update(characters)
			.set({
				email_verified: 1,
				email_verified_at: new Date()
			})
			.where(eq(characters.id, matched_token.character_id));

		// Delete the used token
		await this.db.delete(email_verification_tokens).where(eq(email_verification_tokens.id, matched_token.id));

		return true;
	}

	/**
	 * Checks if a character's email is verified
	 * @param character_id - The character ID
	 * @returns true if verified, false otherwise
	 */
	async isEmailVerified(character_id: number): Promise<boolean> {
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.id, character_id),
			columns: {
				email_verified: true
			}
		});

		return character?.email_verified === 1;
	}

	/**
	 * Gets a character ID by email address
	 * @param email - The email address
	 * @returns The character ID or null if not found
	 */
	async getCharacterIdByEmail(email: string): Promise<number | null> {
		const character = await this.db.query.characters.findFirst({
			where: eq(characters.email, email),
			columns: {
				id: true
			}
		});

		return character?.id ?? null;
	}

	/**
	 * Logs an email verification request for rate limiting
	 * @param email - The email address
	 * @param ip_address - Optional IP address
	 */
	async logVerificationRequest(email: string, ip_address?: string): Promise<void> {
		await this.db.insert(email_verification_requests).values({
			email,
			ip_address: ip_address ?? null
		});
	}

	/**
	 * Checks if an email has exceeded the verification request rate limit
	 * @param email - The email address
	 * @param max_requests - Maximum requests allowed
	 * @param window_hours - Time window in hours
	 * @returns true if rate limit exceeded, false otherwise
	 */
	async checkVerificationRateLimit(
		email: string,
		max_requests: number,
		window_hours: number
	): Promise<boolean> {
		const cutoff_time = new Date();
		cutoff_time.setHours(cutoff_time.getHours() - window_hours);

		const recent_requests = await this.db
			.select()
			.from(email_verification_requests)
			.where(
				and(
					eq(email_verification_requests.email, email),
					sql`${email_verification_requests.requested_at} > ${cutoff_time}`
				)
			);

		return recent_requests.length >= max_requests;
	}
}