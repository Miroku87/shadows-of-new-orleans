// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { eq } from 'drizzle-orm';
import { database_connection } from '../connection';
import { locations, location_groups } from '../schema';
import type {
	Location,
	LocationGroup,
	LocationType,
	CreateLocationData,
	UpdateLocationData,
	CreateLocationGroupData,
	UpdateLocationGroupData
} from '$lib/types/locations';
import { LocationMasterNoteRepository } from './location_master_note_repository';

/**
 * Location repository for database operations
 */
export class LocationRepository {
	private db: ReturnType<typeof database_connection.getDB>;
	private master_note_repository: LocationMasterNoteRepository;

	constructor() {
		this.db = database_connection.getDB();
		this.master_note_repository = new LocationMasterNoteRepository();
	}

	/**
	 * Find location by ID with optional location_group and active master_notes
	 */
	async findById(id: number): Promise<Location | null> {
		const location = await this.db.query.locations.findFirst({
			where: eq(locations.id, id)
		});

		if (!location) {
			return null;
		}

		// Get location_group separately if exists (MariaDB compatible)
		let group = null;
		if (location.location_group_id) {
			group = await this.db.query.location_groups.findFirst({
				where: eq(location_groups.id, location.location_group_id)
			});
		}

		// Get active master notes (MariaDB compatible - separate query)
		const master_notes = await this.master_note_repository.findActiveByLocation(id);

		return {
			...location,
			location_group: group ?? null,
			master_notes
		};
	}

	/**
	 * Find location by handle with optional location_group and active master_notes
	 */
	async findByHandle(handle: string): Promise<Location | null> {
		const location = await this.db.query.locations.findFirst({
			where: eq(locations.handle, handle)
		});

		if (!location) {
			return null;
		}

		// Get location_group separately if exists (MariaDB compatible)
		let group = null;
		if (location.location_group_id) {
			group = await this.db.query.location_groups.findFirst({
				where: eq(location_groups.id, location.location_group_id)
			});
		}

		// Get active master notes (MariaDB compatible - separate query)
		const master_notes = await this.master_note_repository.findActiveByLocation(location.id);

		return {
			...location,
			location_group: group ?? null,
			master_notes
		};
	}

	/**
	 * Find all locations by type
	 */
	async findByType(type: LocationType): Promise<Location[]> {
		const results = await this.db
			.select()
			.from(locations)
			.where(eq(locations.type, type));

		return results;
	}

	/**
	 * Find all locations with their groups and active master_notes
	 */
	async findAll(): Promise<Location[]> {
		const results = await this.db.select().from(locations);

		// Get all location groups (MariaDB compatible)
		const groups_map = new Map();
		const group_ids = [...new Set(results.map((l) => l.location_group_id).filter(Boolean))];

		if (group_ids.length > 0) {
			const groups = await this.db.select().from(location_groups);
			groups.forEach((g) => groups_map.set(g.id, g));
		}

		// Get active master notes for all locations (MariaDB compatible - separate queries)
		const notes_map = new Map();
		for (const location of results) {
			const notes = await this.master_note_repository.findActiveByLocation(location.id);
			notes_map.set(location.id, notes);
		}

		return results.map((location) => ({
			...location,
			location_group: location.location_group_id
				? groups_map.get(location.location_group_id) || null
				: null,
			master_notes: notes_map.get(location.id) || []
		}));
	}

	/**
	 * Create a new location
	 */
	async create(data: CreateLocationData): Promise<Location | null> {
		const now = new Date();
		const result = await this.db.insert(locations).values({
			...data,
			created_at: now,
			updated_at: now
		});

		return this.findById(Number(result[0].insertId));
	}

	/**
	 * Update a location
	 */
	async update(id: number, data: UpdateLocationData): Promise<Location | null> {
		const now = new Date();
		await this.db
			.update(locations)
			.set({
				...data,
				updated_at: now
			})
			.where(eq(locations.id, id));

		return this.findById(id);
	}

	/**
	 * Delete a location
	 */
	async delete(id: number): Promise<void> {
		await this.db.delete(locations).where(eq(locations.id, id));
	}

	/**
	 * Find location group by ID
	 */
	async findGroupById(id: number): Promise<LocationGroup | undefined> {
		return this.db.query.location_groups.findFirst({
			where: eq(location_groups.id, id)
		});
	}

	/**
	 * Find all location groups
	 */
	async findAllGroups(): Promise<LocationGroup[]> {
		return this.db.select().from(location_groups);
	}

	/**
	 * Create a new location group
	 */
	async createGroup(data: CreateLocationGroupData): Promise<LocationGroup | undefined> {
		const now = new Date();
		const result = await this.db.insert(location_groups).values({
			...data,
			created_at: now,
			updated_at: now
		});

		return this.findGroupById(Number(result[0].insertId));
	}

	/**
	 * Update a location group
	 */
	async updateGroup(id: number, data: UpdateLocationGroupData): Promise<LocationGroup | undefined> {
		const now = new Date();
		await this.db
			.update(location_groups)
			.set({
				...data,
				updated_at: now
			})
			.where(eq(location_groups.id, id));

		return this.findGroupById(id);
	}

	/**
	 * Delete a location group
	 */
	async deleteGroup(id: number): Promise<void> {
		await this.db.delete(location_groups).where(eq(location_groups.id, id));
	}

	/**
	 * Find all locations in a specific group
	 */
	async findByGroupId(group_id: number): Promise<Location[]> {
		return this.db.select().from(locations).where(eq(locations.location_group_id, group_id));
	}
}
