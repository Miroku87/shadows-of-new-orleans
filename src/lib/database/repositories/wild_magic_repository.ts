import { eq, asc } from 'drizzle-orm';
import { database_connection } from '../connection';
import { wild_magic_effects } from '../schema';
import type { WildMagicEffect, WildMagicEffectInput } from '$lib/types/wild_magic';

/**
 * Repository for wild magic effects operations
 */
export class WildMagicRepository {
	private db: ReturnType<typeof database_connection.getDB>;

	constructor() {
		this.db = database_connection.getDB();
	}

	/**
	 * Get all wild magic effects ordered by roll number
	 */
	async getAll(): Promise<WildMagicEffect[]> {
		const rows = await this.db
			.select()
			.from(wild_magic_effects)
			.orderBy(asc(wild_magic_effects.roll_number));

		return rows.map(this.mapToWildMagicEffect);
	}

	/**
	 * Get a single wild magic effect by its d100 roll number
	 */
	async getByRollNumber(roll_number: number): Promise<WildMagicEffect | null> {
		const rows = await this.db
			.select()
			.from(wild_magic_effects)
			.where(eq(wild_magic_effects.roll_number, roll_number))
			.limit(1);

		if (rows.length === 0) return null;
		return this.mapToWildMagicEffect(rows[0]);
	}

	/**
	 * Replace all wild magic effects with a new set (DELETE all + INSERT all in transaction)
	 */
	async replaceAll(effects: WildMagicEffectInput[]): Promise<void> {
		const now = new Date();

		await this.db.transaction(async (tx) => {
			await tx.delete(wild_magic_effects);

			if (effects.length === 0) return;

			const rows = effects.map((effect) => ({
				roll_number: effect.roll_number,
				description: effect.description,
				created_at: now,
				updated_at: now
			}));

			await tx.insert(wild_magic_effects).values(rows);
		});
	}

	/** Map a DB row to a WildMagicEffect */
	private mapToWildMagicEffect = (row: typeof wild_magic_effects.$inferSelect): WildMagicEffect => ({
		id: row.id,
		roll_number: row.roll_number,
		description: row.description,
		created_at: row.created_at,
		updated_at: row.updated_at
	});
}
