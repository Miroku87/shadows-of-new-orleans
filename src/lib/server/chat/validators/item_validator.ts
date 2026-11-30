// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import type { SpecialStringMatch, ValidatedSpecialString, ItemUsageCheck } from '$lib/types/chat';
import { database_connection } from '$lib/database/connection';
import { character_items } from '$lib/database/schema';
import { eq, inArray } from 'drizzle-orm';
import { getChatConfig } from '$config/chat_server';

/**
 * Get character items from database
 */
const getCharacterItems = async (character_id: number) => {
	const db = database_connection.getDB();
	return await db.select().from(character_items).where(eq(character_items.character_id, character_id));
};

/**
 * Validate item strings against character's inventory
 */
export const validateItems = async (
	item_matches: SpecialStringMatch[],
	character_id: number,
	is_master: boolean
): Promise<ValidatedSpecialString[]> => {
	if (item_matches.length === 0) {
		return [];
	}

	// Masters can use any item name without validation
	if (is_master) {
		return item_matches.map((match) => ({
			...match,
			is_valid: true
		}));
	}

	// Get character items from database
	const char_items = await getCharacterItems(character_id);
	if (char_items.length === 0) {
		return item_matches.map((match) => ({
			...match,
			is_valid: false,
			validation_error: 'Nessun oggetto nell\'inventario'
		}));
	}

	// Validate each item string
	return item_matches.map((match) => {
		const item = char_items.find((i) => i.name.toLowerCase() === match.content.toLowerCase());

		if (item) {
			return {
				...match,
				is_valid: true,
				item_id: item.id
			};
		}

		return {
			...match,
			is_valid: false,
			validation_error: `Oggetto "${match.content}" non trovato nell'inventario`
		};
	});
};

/**
 * Count usage of each item in the message
 */
export const countItemUsages = (validated_items: ValidatedSpecialString[]): Map<number, number> => {
	const usage_map = new Map<number, number>();

	validated_items.forEach((item) => {
		if (item.is_valid && item.item_id) {
			const current = usage_map.get(item.item_id) || 0;
			usage_map.set(item.item_id, current + 1);
		}
	});

	return usage_map;
};

/**
 * Validate that item usage count doesn't exceed maximum per message
 */
export const validateItemUsageCount = (usage_map: Map<number, number>): string | null => {
	const config = getChatConfig();
	const total_uses = Array.from(usage_map.values()).reduce((sum, count) => sum + count, 0);

	if (total_uses > config.max_item_uses_per_message) {
		return `Troppi usi di oggetti nel messaggio (massimo ${config.max_item_uses_per_message}, richiesti ${total_uses})`;
	}

	return null;
};

/**
 * Check if character has enough quantity for each item usage
 */
export const checkItemUsageAvailability = async (
	character_id: number,
	item_usage_map: Map<number, number>
): Promise<ItemUsageCheck[]> => {
	const db = database_connection.getDB();
	const checks: ItemUsageCheck[] = [];

	// Get all item IDs from the usage map
	const item_ids = Array.from(item_usage_map.keys());

	if (item_ids.length === 0) {
		return checks;
	}

	// Fetch character items directly (items are denormalized in character_items)
	const char_items = await db
		.select()
		.from(character_items)
		.where(
			eq(character_items.character_id, character_id)
		);

	// Check each item in the usage map
	for (const [item_id, requested_quantity] of item_usage_map) {
		const item = char_items.find((ci) => ci.id === item_id);

		if (!item) {
			checks.push({
				item_id,
				item_name: 'Unknown',
				available_quantity: 0,
				requested_quantity,
				can_use: false,
				error: 'Oggetto non trovato nell\'inventario'
			});
			continue;
		}

		// If item is not consumable, it can always be used (no quantity check)
		if (!item.is_consumable) {
			checks.push({
				item_id,
				item_name: item.name,
				available_quantity: item.quantity || 0,
				requested_quantity: 0, // Non-consumable items don't consume quantity
				can_use: true
			});
			continue;
		}

		// For consumable items, check quantity
		const available = item.quantity || 0;
		if (available >= requested_quantity) {
			checks.push({
				item_id,
				item_name: item.name,
				available_quantity: available,
				requested_quantity,
				can_use: true
			});
		} else {
			checks.push({
				item_id,
				item_name: item.name,
				available_quantity: available,
				requested_quantity,
				can_use: false,
				error: `Quantità insufficiente (disponibili: ${available}, richiesti: ${requested_quantity})`
			});
		}
	}

	return checks;
};
