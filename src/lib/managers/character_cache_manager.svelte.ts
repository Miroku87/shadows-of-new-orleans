// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-21
//

import type { CachedCharacter } from "$lib/types/character";
import { normalizeForSearch } from "$lib/utils/strings";

/**
 * Character Cache Manager
 * Singleton manager to cache character data (id, name, thumbnail) for O(1) lookups
 */
class CharacterCacheManager {
	private characters_record: Record<number, CachedCharacter> = $state({});
	private is_loading = $state(false);
	private is_loaded = $state(false);
	private error = $state<string | null>(null);

	/**
	 * Loads all characters from the API and stores them in the cache
	 */
	loadAll = async (): Promise<void> => {
		// Skip if already loading or loaded
		if (this.is_loading || this.is_loaded) {
			return;
		}

		this.is_loading = true;
		this.error = null;

		try {
			const response = await fetch("/api/characters/minimal");

			if (!response.ok) {
				throw new Error(`Failed to load characters: ${response.statusText}`);
			}

			const characters: CachedCharacter[] = await response.json();

			// Populate the record
			const new_record: Record<number, CachedCharacter> = {};
			for (const character of characters) {
				new_record[character.id] = character;
			}

			this.characters_record = new_record;
			this.is_loaded = true;
		} catch (err) {
			this.error = err instanceof Error ? err.message : "Unknown error";
			console.error("Failed to load character cache:", err);
		} finally {
			this.is_loading = false;
		}
	};

	/**
	 * Gets a character by ID from the cache
	 */
	getCharacter = (character_id: number): CachedCharacter | undefined => {
		return this.characters_record[character_id];
	};

	/**
	 * Gets a character by name from the cache, ignoring case and accents
	 */
	getCharacterByName = (name: string): CachedCharacter | undefined => {
		const normalized_name = normalizeForSearch(name);
		return Object.values(this.characters_record).find(
			(character) => normalizeForSearch(character.name) === normalized_name
		);
	};

	/**
	 * Checks if a character exists in the cache
	 */
	hasCharacter = (character_id: number): boolean => {
		return character_id in this.characters_record;
	};

	/**
	 * Adds or updates a character in the cache
	 */
	updateCharacter = (character: CachedCharacter): void => {
		this.characters_record[character.id] = character;
	};

	/**
	 * Gets the loading state
	 */
	get loading(): boolean {
		return this.is_loading;
	}

	/**
	 * Gets the loaded state
	 */
	get loaded(): boolean {
		return this.is_loaded;
	}

	/**
	 * Gets the error state
	 */
	get errorMessage(): string | null {
		return this.error;
	}

	/**
	 * Clears the cache
	 */
	clear = (): void => {
		this.characters_record = {};
		this.is_loaded = false;
		this.error = null;
	};
}

// Export singleton instance
export const characterCacheManager = new CharacterCacheManager();
