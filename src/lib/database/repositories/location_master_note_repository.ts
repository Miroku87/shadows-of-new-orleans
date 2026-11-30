// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { eq, and, lte, gte, or, isNull, inArray } from 'drizzle-orm';
import { database_connection } from '../connection';
import { location_master_notes, characters } from '../schema';
import type {
	CreateLocationMasterNoteData,
	UpdateLocationMasterNoteData,
	UpdateLocationMasterNotesPayload
} from '$lib/types/chat';

/**
 * Location master note repository for database operations
 */
export class LocationMasterNoteRepository {
	private db: ReturnType<typeof database_connection.getDB>;

	constructor() {
		this.db = database_connection.getDB();
	}

	/**
	 * Find active notes for a location (within start/expiry dates)
	 */
	async findActiveByLocation(location_id: number) {
		const now = new Date();

		const results = await this.db
			.select({
				id: location_master_notes.id,
				location_id: location_master_notes.location_id,
				note: location_master_notes.note,
				character_id: location_master_notes.character_id,
				starts_at: location_master_notes.starts_at,
				expires_at: location_master_notes.expires_at,
				created_at: location_master_notes.created_at,
				creator_name: characters.name
			})
			.from(location_master_notes)
			.innerJoin(characters, eq(location_master_notes.character_id, characters.id))
			.where(
				and(
					eq(location_master_notes.location_id, location_id),
					lte(location_master_notes.starts_at, now),
					or(isNull(location_master_notes.expires_at), gte(location_master_notes.expires_at, now))
				)
			);

		return results.map((r) => ({
			id: r.id,
			location_id: r.location_id,
			note: r.note,
			character_id: r.character_id,
			starts_at: r.starts_at,
			expires_at: r.expires_at,
			created_at: r.created_at,
			creator: {
				id: r.character_id,
				name: r.creator_name
			}
		}));
	}

	/**
	 * Create a new location master note
	 */
	async create(data: CreateLocationMasterNoteData) {
		const now = new Date();

		const result = await this.db.insert(location_master_notes).values({
			location_id: data.location_id,
			note: data.note,
			character_id: data.character_id,
			starts_at: data.starts_at,
			expires_at: data.expires_at || null,
			created_at: now
		});

		return this.findById(Number(result[0].insertId));
	}

	/**
	 * Find note by ID with creator info
	 */
	async findById(id: number) {
		const results = await this.db
			.select({
				id: location_master_notes.id,
				location_id: location_master_notes.location_id,
				note: location_master_notes.note,
				character_id: location_master_notes.character_id,
				starts_at: location_master_notes.starts_at,
				expires_at: location_master_notes.expires_at,
				created_at: location_master_notes.created_at,
				creator_name: characters.name
			})
			.from(location_master_notes)
			.innerJoin(characters, eq(location_master_notes.character_id, characters.id))
			.where(eq(location_master_notes.id, id));

		if (results.length === 0) {
			return null;
		}

		const r = results[0];
		return {
			id: r.id,
			location_id: r.location_id,
			note: r.note,
			character_id: r.character_id,
			starts_at: r.starts_at,
			expires_at: r.expires_at,
			created_at: r.created_at,
			creator: {
				id: r.character_id,
				name: r.creator_name
			}
		};
	}

	/**
	 * Update a location master note
	 */
	async update(id: number, data: UpdateLocationMasterNoteData) {
		await this.db.update(location_master_notes).set(data).where(eq(location_master_notes.id, id));

		return this.findById(id);
	}

	/**
	 * Delete a location master note
	 */
	async delete(id: number): Promise<void> {
		await this.db.delete(location_master_notes).where(eq(location_master_notes.id, id));
	}

	/**
	 * Find all master notes for a location (both active and inactive)
	 */
	async findByLocation(location_id: number) {
		return this.db.select().from(location_master_notes).where(eq(location_master_notes.location_id, location_id));
	}

	/**
	 * Bulk update location master notes (create, update, delete) in a single transaction
	 */
	async bulkUpdate(location_id: number, character_id: number, payload: UpdateLocationMasterNotesPayload) {
		const result = await this.db.transaction(async (tx) => {
			const now = new Date();

			// 1. Delete notes
			if (payload.notes_to_delete.length > 0) {
				await tx
					.delete(location_master_notes)
					.where(
						and(
							inArray(location_master_notes.id, payload.notes_to_delete),
							eq(location_master_notes.location_id, location_id)
						)
					);
			}

			// 2. Update existing notes
			for (const note of payload.notes_to_update) {
				await tx
					.update(location_master_notes)
					.set({
						note: note.note,
						starts_at: note.starts_at,
						expires_at: note.expires_at
					})
					.where(
						and(
							eq(location_master_notes.id, note.id),
							eq(location_master_notes.location_id, location_id)
						)
					);
			}

			// 3. Create new notes
			if (payload.notes_to_create.length > 0) {
				const values_to_insert = payload.notes_to_create.map((note) => ({
					location_id,
					note: note.note,
					character_id,
					starts_at: note.starts_at,
					expires_at: note.expires_at || null,
					created_at: now
				}));

				await tx.insert(location_master_notes).values(values_to_insert);
			}

			// Return active notes from the transaction context
			const results = await tx
				.select({
					id: location_master_notes.id,
					location_id: location_master_notes.location_id,
					note: location_master_notes.note,
					character_id: location_master_notes.character_id,
					starts_at: location_master_notes.starts_at,
					expires_at: location_master_notes.expires_at,
					created_at: location_master_notes.created_at,
					creator_name: characters.name
				})
				.from(location_master_notes)
				.innerJoin(characters, eq(location_master_notes.character_id, characters.id))
				.where(
					and(
						eq(location_master_notes.location_id, location_id),
						lte(location_master_notes.starts_at, now),
						or(isNull(location_master_notes.expires_at), gte(location_master_notes.expires_at, now))
					)
				);

			return results.map((r) => ({
				id: r.id,
				location_id: r.location_id,
				note: r.note,
				character_id: r.character_id,
				starts_at: r.starts_at,
				expires_at: r.expires_at,
				created_at: r.created_at,
				creator: {
					id: r.character_id,
					name: r.creator_name
				}
			}));
		});

		return result;
	}
}
