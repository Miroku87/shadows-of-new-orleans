// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { eq, and, like, sql, desc, asc, inArray, ne } from 'drizzle-orm';
import { database_connection } from '../connection';
import {
	abilities,
	ability_races,
	ability_sub_races,
	ability_skills_modified,
	ability_requirements,
	character_abilities,
	characters
} from '../schema';
import {
	mapToFullAbility,
	mapToFullAbilities,
	type AbilityWithRelations,
	groupAbilitiesByType
} from '../mappers/ability_mapper';
import type {
	Ability,
	AbilitiesFilter,
	AbilitiesByType,
	CreateAbilityPayload,
	UpdateAbilityPayload,
	AbilityUsageInfo
} from '../../types/ability';

/**
 * Ability repository for database operations
 */
export class AbilityRepository {
	private db: ReturnType<typeof database_connection.getDB>;

	constructor() {
		this.db = database_connection.getDB();
	}

	/**
	 * Get ability by ID with all relations. Returns only active abilities by default.
	 */
	async getAbilityById(ability_id: number, only_active: boolean = true): Promise<Ability | null> {
		const conditions = only_active
			? and(eq(abilities.id, ability_id), eq(abilities.is_active, true))
			: eq(abilities.id, ability_id);

		const ability = await this.db.query.abilities.findFirst({
			where: conditions
		});

		if (!ability) {
			return null;
		}

		// Get related data separately
		const races = await this.db
			.select()
			.from(ability_races)
			.where(eq(ability_races.ability_id, ability_id));

		const sub_races = await this.db
			.select()
			.from(ability_sub_races)
			.where(eq(ability_sub_races.ability_id, ability_id));

		const skills_modified = await this.db
			.select()
			.from(ability_skills_modified)
			.where(eq(ability_skills_modified.ability_id, ability_id));

		const requirements = await this.db
			.select()
			.from(ability_requirements)
			.where(eq(ability_requirements.ability_id, ability_id));

		return mapToFullAbility({ ...ability, races, sub_races, skills_modified, requirements } as AbilityWithRelations);
	}

	/**
	 * Get ability by IDs with all relations
	 */
	async getAbilityByIds(ability_ids: number[], group: boolean = true): Promise<Ability[] | AbilitiesByType | null> {
		if (ability_ids.length === 0) {
			return group ? { common: [], flaws: [], race: [], race_at_birth: [] } : [];
		}

		const abilities_list = await this.db.query.abilities.findMany({
			where: inArray(abilities.id, ability_ids)
		});

		if (!abilities_list || abilities_list.length === 0) {
			return null;
		}

		// Get all related data for these abilities
		const races = await this.db
			.select()
			.from(ability_races)
			.where(inArray(ability_races.ability_id, ability_ids));

		const sub_races = await this.db
			.select()
			.from(ability_sub_races)
			.where(inArray(ability_sub_races.ability_id, ability_ids));

		const skills_modified = await this.db
			.select()
			.from(ability_skills_modified)
			.where(inArray(ability_skills_modified.ability_id, ability_ids));

		const requirements = await this.db
			.select()
			.from(ability_requirements)
			.where(inArray(ability_requirements.ability_id, ability_ids));

		// Map relations to abilities
		const abilities_with_relations = abilities_list.map(ability => ({
			...ability,
			races: races.filter(r => r.ability_id === ability.id),
			sub_races: sub_races.filter(sr => sr.ability_id === ability.id),
			skills_modified: skills_modified.filter(sm => sm.ability_id === ability.id),
			requirements: requirements.filter(req => req.ability_id === ability.id)
		}));

		const mapped_abilities = mapToFullAbilities(abilities_with_relations as AbilityWithRelations[]);
		if (!group) return mapped_abilities;

		return groupAbilitiesByType(mapped_abilities);
	}

	/**
	 * Get ability by name with all relations
	 */
	async getAbilityByName(name: string): Promise<Ability | null> {
		const ability = await this.db.query.abilities.findFirst({
			where: eq(abilities.name, name)
		});

		if (!ability) {
			return null;
		}

		// Get related data separately
		const races = await this.db
			.select()
			.from(ability_races)
			.where(eq(ability_races.ability_id, ability.id));

		const sub_races = await this.db
			.select()
			.from(ability_sub_races)
			.where(eq(ability_sub_races.ability_id, ability.id));

		const skills_modified = await this.db
			.select()
			.from(ability_skills_modified)
			.where(eq(ability_skills_modified.ability_id, ability.id));

		const requirements = await this.db
			.select()
			.from(ability_requirements)
			.where(eq(ability_requirements.ability_id, ability.id));

		return mapToFullAbility({ ...ability, races, sub_races, skills_modified, requirements } as AbilityWithRelations);
	}

	/**
	 * Build base conditions for ability filtering
	 */
	private buildBaseConditions(options: AbilitiesFilter): any[] {
		const { type, use_type, cost_min, cost_max, search, include_inactive } = options;
		const conditions = [];

		// Filter out inactive abilities by default
		if (!include_inactive) {
			conditions.push(eq(abilities.is_active, true));
		}

		if (type) {
			conditions.push(eq(abilities.type, type));
		}
		if (use_type) {
			conditions.push(eq(abilities.use_type, use_type));
		}
		if (cost_min !== undefined) {
			conditions.push(sql`${abilities.cost} >= ${cost_min}`);
		}
		if (cost_max !== undefined) {
			conditions.push(sql`${abilities.cost} <= ${cost_max}`);
		}
		if (search) {
			conditions.push(like(abilities.name, `%${search}%`));
		}

		return conditions;
	}

	/**
	 * Apply specific race and sub_race filters to conditions
	 */
	private async applySpecificRaceFilters(conditions: any[], race?: string, sub_race?: string): Promise<boolean> {
		// Handle race filtering
		let ability_ids_by_race: number[] | undefined;
		if (race) {
			const race_results = await this.db
				.select({ ability_id: ability_races.ability_id })
				.from(ability_races)
				.where(eq(ability_races.race, race));
			ability_ids_by_race = race_results.map(r => r.ability_id);
		}

		// Handle sub_race filtering
		let ability_ids_by_sub_race: number[] | undefined;
		if (sub_race) {
			const sub_race_results = await this.db
				.select({ ability_id: ability_sub_races.ability_id })
				.from(ability_sub_races)
				.where(eq(ability_sub_races.sub_race, sub_race));
			ability_ids_by_sub_race = sub_race_results.map(r => r.ability_id);
		}

		// Combine race and sub_race filters
		if (ability_ids_by_race || ability_ids_by_sub_race) {
			let filtered_ids = ability_ids_by_race;
			if (ability_ids_by_sub_race) {
				if (filtered_ids) {
					// Intersection of both filters
					filtered_ids = filtered_ids.filter(id => ability_ids_by_sub_race!.includes(id));
				} else {
					filtered_ids = ability_ids_by_sub_race;
				}
			}

			if (filtered_ids && filtered_ids.length > 0) {
				conditions.push(inArray(abilities.id, filtered_ids));
				return true;
			} else {
				// No abilities match the race/sub_race filters
				return false;
			}
		}

		return true;
	}

	/**
	 * Build order by clause for ability queries
	 */
	private buildOrderBy(order_by: string = 'name', order_direction: string = 'asc'): any {
		// Build order by - only allow specific columns for ordering
		const valid_order_columns = {
			id: abilities.id,
			name: abilities.name,
			type: abilities.type,
			cost: abilities.cost
		};
		const order_column = valid_order_columns[order_by as keyof typeof valid_order_columns] || abilities.name;
		const order_fn = order_direction === 'desc' ? desc : asc;

		return order_fn(order_column);
	}

	/**
	 * Get all abilities with filtering and pagination
	 */
	async getAbilities(options: AbilitiesFilter = {}): Promise<AbilitiesByType> {
		const {
			limit = 999,
			offset = 0,
			race,
			sub_race,
			order_by = 'name',
			order_direction = 'asc'
		} = options;

		// Build base conditions
		const conditions = this.buildBaseConditions(options);

		// Apply race/sub_race filters if specified
		if (race || sub_race) {
			const hasResults = await this.applySpecificRaceFilters(conditions, race, sub_race);
			if (!hasResults) {
				return { common: [], flaws: [], race: [], race_at_birth: [] };
			}
		}

		// Execute query
		const abilities_list = await this.db.query.abilities.findMany({
			where: conditions.length > 0 ? and(...conditions) : undefined,
			limit,
			offset,
			orderBy: this.buildOrderBy(order_by, order_direction)
		});

		if (abilities_list.length === 0) {
			return { common: [], flaws: [], race: [], race_at_birth: [] };
		}

		const ability_ids = abilities_list.map(a => a.id);

		// Get all related data for these abilities
		const races = await this.db
			.select()
			.from(ability_races)
			.where(inArray(ability_races.ability_id, ability_ids));

		const sub_races = await this.db
			.select()
			.from(ability_sub_races)
			.where(inArray(ability_sub_races.ability_id, ability_ids));

		const skills_modified = await this.db
			.select()
			.from(ability_skills_modified)
			.where(inArray(ability_skills_modified.ability_id, ability_ids));

		const requirements = await this.db
			.select()
			.from(ability_requirements)
			.where(inArray(ability_requirements.ability_id, ability_ids));

		// Map relations to abilities
		const abilities_with_relations = abilities_list.map(ability => ({
			...ability,
			races: races.filter(r => r.ability_id === ability.id),
			sub_races: sub_races.filter(sr => sr.ability_id === ability.id),
			skills_modified: skills_modified.filter(sm => sm.ability_id === ability.id),
			requirements: requirements.filter(req => req.ability_id === ability.id)
		}));

		return groupAbilitiesByType(mapToFullAbilities(abilities_with_relations as AbilityWithRelations[]));
	}

	/**
	 * Get abilities for a specific race and optional sub_race
	 */
	async getAbilitiesForRace(race: string, sub_race?: string, options: Omit<AbilitiesFilter, 'race' | 'sub_race'> = {}): Promise<Ability[]> {
		return (await this.getAbilities({ ...options, race, sub_race })).race;
	}

	/**
	 * Get common abilities (type = 'common', available to all races)
	 */
	async getCommonAbilities(options: Omit<AbilitiesFilter, 'type' | 'race' | 'sub_race'> = {}): Promise<AbilitiesByType> {
		return this.getAbilities({ ...options, type: 'common' });
	}

	/**
	 * Get race abilities (type = 'race', with race restrictions)
	 */
	async getRaceAbilities(): Promise<Ability[]> {
		return (await this.getAbilities({ type: 'race' })).race;
	}

	/**
	 * Get flaws (abilities with type = 'flaw')
	 */
	async getFlaws(): Promise<Ability[]> {
		return (await this.getAbilities({ type: 'flaw', order_by: 'name', order_direction: 'asc' })).flaws;
	}

	/**
	 * Get abilities at birth (abilities with type = 'race_at_birth')
	 */
	async getRaceAtBirthAbilities(): Promise<Ability[]> {
		return (await this.getAbilities({ type: 'race_at_birth', order_by: 'name', order_direction: 'asc' })).race_at_birth;
	}

	/**
	 * Count total abilities (for pagination)
	 */
	async countAbilities(options: Omit<AbilitiesFilter, 'limit' | 'offset' | 'order_by' | 'order_direction'> = {}): Promise<number> {
		const { type, use_type, cost_min, cost_max, search, race, sub_race, include_inactive } = options;

		// Build where conditions
		const conditions = [];

		if (!include_inactive) {
			conditions.push(eq(abilities.is_active, true));
		}
		if (type) {
			conditions.push(eq(abilities.type, type));
		}
		if (use_type) {
			conditions.push(eq(abilities.use_type, use_type));
		}
		if (cost_min !== undefined) {
			conditions.push(sql`${abilities.cost} >= ${cost_min}`);
		}
		if (cost_max !== undefined) {
			conditions.push(sql`${abilities.cost} <= ${cost_max}`);
		}
		if (search) {
			conditions.push(like(abilities.name, `%${search}%`));
		}

		// Note: race/sub_race filtering for count would require joining with ability_races/ability_sub_races
		// For now we skip it as it's rarely used in count queries
		if (race || sub_race) {
			console.warn('Count with race/sub_race filtering is not implemented - returning approximate count');
		}

		const result = await this.db
			.select({ count: sql<number>`count(*)` })
			.from(abilities)
			.where(conditions.length > 0 ? and(...conditions) : undefined);

		return result[0]?.count || 0;
	}

	/**
	 * Check if ability name exists
	 */
	async abilityNameExists(name: string): Promise<boolean> {
		const ability = await this.db.query.abilities.findFirst({
			where: eq(abilities.name, name),
			columns: { id: true }
		});

		return ability !== undefined;
	}

	/**
	 * Get distinct races in abilities table
	 */
	async getRaces(): Promise<string[]> {
		const races = await this.db.selectDistinct({ race: ability_races.race })
			.from(ability_races);

		return races.map(row => row.race);
	}

	/**
	 * Get distinct sub races in abilities table
	 */
	async getSubRaces(): Promise<string[]> {
		const sub_races = await this.db.selectDistinct({ sub_race: ability_sub_races.sub_race })
			.from(ability_sub_races);

		return sub_races.map(row => row.sub_race);
	}

	/**
	 * Check if ability name exists excluding a specific ability ID (for update validation)
	 */
	async abilityNameExistsExcluding(name: string, exclude_id: number): Promise<boolean> {
		const ability = await this.db.query.abilities.findFirst({
			where: and(eq(abilities.name, name), ne(abilities.id, exclude_id)),
			columns: { id: true }
		});

		return ability !== undefined;
	}

	/**
	 * Create a new ability with all relations in a transaction
	 */
	async createAbility(data: CreateAbilityPayload): Promise<Ability | null> {
		const ability_id = await this.db.transaction(async (tx) => {
			// Insert main ability record
			const result = await tx.insert(abilities).values({
				name: data.name,
				type: data.type,
				use_type: data.use_type,
				description: data.description,
				cost: data.cost,
				is_upgradable: data.is_upgradable,
				duration_turns: data.duration_turns ?? 0,
				duration_hours: data.duration_hours ?? 0,
				duration_type: data.duration_type ?? 'combat',
				is_active: true
			});

			const new_id = Number(result[0].insertId);

			// Insert race restrictions
			if (data.races.length > 0) {
				await tx.insert(ability_races).values(
					data.races.map(race => ({ ability_id: new_id, race }))
				);
			}

			// Insert sub-race restrictions
			if (data.sub_races.length > 0) {
				await tx.insert(ability_sub_races).values(
					data.sub_races.map(sub_race => ({ ability_id: new_id, sub_race }))
				);
			}

			// Insert skills modified
			if (data.skills_modified.length > 0) {
				await tx.insert(ability_skills_modified).values(
					data.skills_modified.map(skill_name => ({ ability_id: new_id, skill_name }))
				);
			}

			// Insert requirements
			if (data.requirements) {
				const requirement_rows = this.flattenRequirements(data.requirements, new_id);
				if (requirement_rows.length > 0) {
					await tx.insert(ability_requirements).values(requirement_rows);
				}
			}

			return new_id;
		});

		return this.getAbilityById(ability_id);
	}

	/**
	 * Update an existing ability and its relations in a transaction
	 */
	async updateAbility(id: number, data: UpdateAbilityPayload): Promise<Ability | null> {
		await this.db.transaction(async (tx) => {
			// Update scalar fields on the abilities table
			const scalar_updates: Record<string, unknown> = {};
			if (data.name !== undefined) scalar_updates.name = data.name;
			if (data.type !== undefined) scalar_updates.type = data.type;
			if (data.use_type !== undefined) scalar_updates.use_type = data.use_type;
			if (data.description !== undefined) scalar_updates.description = data.description;
			if (data.cost !== undefined) scalar_updates.cost = data.cost;
			if (data.is_upgradable !== undefined) scalar_updates.is_upgradable = data.is_upgradable;
			if (data.duration_turns !== undefined) scalar_updates.duration_turns = data.duration_turns;
			if (data.duration_hours !== undefined) scalar_updates.duration_hours = data.duration_hours;
			if (data.duration_type !== undefined) scalar_updates.duration_type = data.duration_type;
			if (data.is_active !== undefined) scalar_updates.is_active = data.is_active;

			if (Object.keys(scalar_updates).length > 0) {
				await tx.update(abilities).set(scalar_updates).where(eq(abilities.id, id));
			}

			// Delete + reinsert races if provided
			if (data.races !== undefined) {
				await tx.delete(ability_races).where(eq(ability_races.ability_id, id));
				if (data.races.length > 0) {
					await tx.insert(ability_races).values(
						data.races.map(race => ({ ability_id: id, race }))
					);
				}
			}

			// Delete + reinsert sub_races if provided
			if (data.sub_races !== undefined) {
				await tx.delete(ability_sub_races).where(eq(ability_sub_races.ability_id, id));
				if (data.sub_races.length > 0) {
					await tx.insert(ability_sub_races).values(
						data.sub_races.map(sub_race => ({ ability_id: id, sub_race }))
					);
				}
			}

			// Delete + reinsert skills_modified if provided
			if (data.skills_modified !== undefined) {
				await tx.delete(ability_skills_modified).where(eq(ability_skills_modified.ability_id, id));
				if (data.skills_modified.length > 0) {
					await tx.insert(ability_skills_modified).values(
						data.skills_modified.map(skill_name => ({ ability_id: id, skill_name }))
					);
				}
			}

			// Delete + reinsert requirements if provided
			if (data.requirements !== undefined) {
				await tx.delete(ability_requirements).where(eq(ability_requirements.ability_id, id));
				const requirement_rows = this.flattenRequirements(data.requirements, id);
				if (requirement_rows.length > 0) {
					await tx.insert(ability_requirements).values(requirement_rows);
				}
			}
		});

		return this.getAbilityById(id);
	}

	/**
	 * Deactivate an ability (soft delete)
	 */
	async deactivateAbility(id: number): Promise<void> {
		await this.db.update(abilities).set({ is_active: false }).where(eq(abilities.id, id));
	}

	/**
	 * Activate an ability
	 */
	async activateAbility(id: number): Promise<void> {
		await this.db.update(abilities).set({ is_active: true }).where(eq(abilities.id, id));
	}

	/**
	 * Get usage info: which characters have this ability assigned
	 */
	async getAbilityUsageInfo(id: number): Promise<AbilityUsageInfo> {
		const usages = await this.db
			.select({
				character_name: characters.name
			})
			.from(character_abilities)
			.innerJoin(characters, eq(characters.id, character_abilities.character_id))
			.where(eq(character_abilities.ability_id, id));

		return {
			character_count: usages.length,
			character_names: usages.map(u => u.character_name)
		};
	}

	/**
	 * Flatten AbilityRequirements into DB rows for insertion
	 */
	private flattenRequirements(
		requirements: NonNullable<CreateAbilityPayload['requirements']>,
		ability_id: number
	): Array<{ ability_id: number; requirement_type: 'skills' | 'abilities'; requirement_key: string; min_value: number | null }> {
		const rows: Array<{ ability_id: number; requirement_type: 'skills' | 'abilities'; requirement_key: string; min_value: number | null }> = [];

		if (requirements.skills) {
			for (const skill_req of requirements.skills) {
				rows.push({
					ability_id,
					requirement_type: 'skills',
					requirement_key: skill_req.skill,
					min_value: skill_req.min_value
				});
			}
		}

		if (requirements.abilities) {
			for (const ability_req of requirements.abilities) {
				rows.push({
					ability_id,
					requirement_type: 'abilities',
					requirement_key: ability_req,
					min_value: null
				});
			}
		}

		return rows;
	}
}