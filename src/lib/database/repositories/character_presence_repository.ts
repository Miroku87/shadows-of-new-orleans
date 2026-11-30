// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { eq, and, lt, sql } from 'drizzle-orm';
import { database_connection } from '../connection';
import { character_presence, characters } from '../schema';

/**
 * Character presence repository for database operations
 */
export class CharacterPresenceRepository {
	private db: ReturnType<typeof database_connection.getDB>;

	constructor() {
		this.db = database_connection.getDB();
	}

	/**
	 * Upsert character presence (create or update). When is_active_participant is
	 * provided it is persisted; when omitted, an existing value is preserved and a
	 * new record defaults to true (a DB presence record means active participant).
	 */
	async upsert(
		location_id: number,
		character_id: number,
		connection_id?: string,
		is_active_participant?: boolean
	) {
		const now = new Date();

		// Check if presence exists
		const existing = await this.db.query.character_presence.findFirst({
			where: and(
				eq(character_presence.character_id, character_id),
				eq(character_presence.location_id, location_id)
			)
		});

		if (existing) {
			// Update existing
			await this.db
				.update(character_presence)
				.set({
					connection_id: connection_id || existing.connection_id,
					is_active_participant:
						is_active_participant ?? existing.is_active_participant,
					last_activity_at: now,
					connected_at: connection_id ? now : existing.connected_at,
					updated_at: now
				})
				.where(
					and(
						eq(character_presence.character_id, character_id),
						eq(character_presence.location_id, location_id)
					)
				);

			return this.findByCharacterAndLocation(character_id, location_id);
		} else {
			// Insert new
			await this.db.insert(character_presence).values({
				character_id,
				location_id,
				connection_id: connection_id || null,
				is_active_participant: is_active_participant ?? true,
				connected_at: connection_id ? now : null,
				last_activity_at: now,
				entered_at: now,
				created_at: now,
				updated_at: now
			});

			return this.findByCharacterAndLocation(character_id, location_id);
		}
	}

	/**
	 * Update last activity timestamp
	 */
	async updateActivity(character_id: number, location_id: number): Promise<void> {
		const now = new Date();
		await this.db
			.update(character_presence)
			.set({
				last_activity_at: now,
				updated_at: now
			})
			.where(
				and(
					eq(character_presence.character_id, character_id),
					eq(character_presence.location_id, location_id)
				)
			);
	}

	/**
	 * Update last activity timestamp (alias for updateActivity)
	 */
	async updateLastActivity(location_id: number, character_id: number): Promise<void> {
		return this.updateActivity(character_id, location_id);
	}

	/**
	 * Update last activity to a specific date (for testing)
	 */
	async updateLastActivityToDate(
		location_id: number,
		character_id: number,
		date: Date
	): Promise<void> {
		await this.db
			.update(character_presence)
			.set({
				last_activity_at: date,
				updated_at: new Date()
			})
			.where(
				and(
					eq(character_presence.character_id, character_id),
					eq(character_presence.location_id, location_id)
				)
			);
	}

	/**
	 * Find all characters present in a location with character info
	 */
	async findByLocation(location_id: number) {
		const results = await this.db
			.select({
				id: character_presence.id,
				character_id: character_presence.character_id,
				location_id: character_presence.location_id,
				is_active_participant: character_presence.is_active_participant,
				last_activity_at: character_presence.last_activity_at,
				entered_at: character_presence.entered_at,
				created_at: character_presence.created_at,
				updated_at: character_presence.updated_at,
				character_name: characters.name,
				character_thumbnail: characters.profile_thumbnail,
				character_role: characters.role,
				character_is_master: sql<boolean>`${characters.role} IN ('master', 'admin')`
			})
			.from(character_presence)
			.innerJoin(characters, eq(character_presence.character_id, characters.id))
			.where(eq(character_presence.location_id, location_id));

		return results.map((r) => ({
			id: r.id,
			character_id: r.character_id,
			location_id: r.location_id,
			is_active_participant: r.is_active_participant,
			last_activity_at: r.last_activity_at,
			entered_at: r.entered_at,
			created_at: r.created_at,
			updated_at: r.updated_at,
			character: {
				id: r.character_id,
				name: r.character_name,
				profile_thumbnail: r.character_thumbnail,
				role: r.character_role,
				is_master: r.character_is_master
			}
		}));
	}

	/**
	 * Find presence by character and location
	 */
	async findByCharacterAndLocation(character_id: number, location_id: number) {
		const result = await this.db
			.select({
				id: character_presence.id,
				character_id: character_presence.character_id,
				location_id: character_presence.location_id,
				is_active_participant: character_presence.is_active_participant,
				last_activity_at: character_presence.last_activity_at,
				entered_at: character_presence.entered_at,
				created_at: character_presence.created_at,
				updated_at: character_presence.updated_at,
				character_name: characters.name,
				character_thumbnail: characters.profile_thumbnail,
				character_role: characters.role,
				character_is_master: sql<boolean>`${characters.role} IN ('master', 'admin')`
			})
			.from(character_presence)
			.innerJoin(characters, eq(character_presence.character_id, characters.id))
			.where(
				and(
					eq(character_presence.character_id, character_id),
					eq(character_presence.location_id, location_id)
				)
			);

		if (result.length === 0) {
			return null;
		}

		const r = result[0];
		return {
			id: r.id,
			character_id: r.character_id,
			location_id: r.location_id,
			is_active_participant: r.is_active_participant,
			last_activity_at: r.last_activity_at,
			entered_at: r.entered_at,
			created_at: r.created_at,
			updated_at: r.updated_at,
			character: {
				id: r.character_id,
				name: r.character_name,
				profile_thumbnail: r.character_thumbnail,
				role: r.character_role,
				is_master: r.character_is_master
			}
		};
	}

	/**
	 * Find all locations where a character is present (minimal data)
	 */
	async findAllByCharacter(character_id: number) {
		return await this.db
			.select({
				character_id: character_presence.character_id,
				location_id: character_presence.location_id,
				connection_id: character_presence.connection_id,
				is_active_participant: character_presence.is_active_participant
			})
			.from(character_presence)
			.where(eq(character_presence.character_id, character_id));
	}

	/**
	 * Remove all presences for a character (logout from all locations)
	 */
	async removeAllByCharacter(character_id: number): Promise<void> {
		await this.db
			.delete(character_presence)
			.where(eq(character_presence.character_id, character_id));
	}

	/**
	 * Find characters inactive for specific number of minutes
	 */
	async findInactiveFor(minutes: number) {
		const cutoff = new Date();
		cutoff.setMinutes(cutoff.getMinutes() - minutes);

		const results = await this.db
			.select()
			.from(character_presence)
			.where(lt(character_presence.last_activity_at, cutoff));

		return results;
	}

	/**
	 * Remove inactive presences (older than specified minutes)
	 * @param minutes - Number of minutes of inactivity
	 * @param location_id - Optional location ID to filter by specific location
	 */
	async removeInactive(minutes: number, location_id?: number): Promise<void> {
		const cutoff = new Date();
		cutoff.setMinutes(cutoff.getMinutes() - minutes);

		// When minutes is 0, add 1 second to cutoff to handle race conditions
		// This ensures records created "now" are included
		if (minutes === 0) {
			cutoff.setSeconds(cutoff.getSeconds() + 1);
		}

		if (location_id !== undefined) {
			await this.db
				.delete(character_presence)
				.where(
					and(eq(character_presence.location_id, location_id), lt(character_presence.last_activity_at, cutoff))
				);
		} else {
			await this.db.delete(character_presence).where(lt(character_presence.last_activity_at, cutoff));
		}
	}

	/**
	 * Remove specific presence (explicit logout)
	 */
	async remove(location_id: number, character_id: number): Promise<void> {
		await this.db
			.delete(character_presence)
			.where(
				and(
					eq(character_presence.character_id, character_id),
					eq(character_presence.location_id, location_id)
				)
			);
	}

	/**
	 * Remove all presences for a character (logout from all locations)
	 */
	async removeAllForCharacter(character_id: number): Promise<void> {
		await this.db.delete(character_presence).where(eq(character_presence.character_id, character_id));
	}
}
