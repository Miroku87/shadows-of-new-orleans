import type { PrivateCharacter } from "$lib/types/character";

/**
 * Singleton character manager for handling character state
 */
class CharacterManager {
    private static instance: CharacterManager;
    private character: PrivateCharacter | null = $state(null);

    private constructor() { }

    static getInstance = (): CharacterManager => {
        if (!CharacterManager.instance) {
            CharacterManager.instance = new CharacterManager();
        }
        return CharacterManager.instance;
    }

    isCharacterSet = () => {
        if (!this.character) return false;
        return true;
    }

    setCharacter = (character: PrivateCharacter) => {
        this.character = character;
    }

    clearCharacter = () => {
        this.character = null;
    }

    getCharacter = (): PrivateCharacter | null => {
        return this.character;
    }
}

export const characterManager = CharacterManager.getInstance();
