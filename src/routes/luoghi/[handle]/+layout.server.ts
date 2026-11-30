import { AbilityRepository, CharacterRepository } from '$lib/database';

export const load = async ({ params }) => {
    const characters_repo = new CharacterRepository();
    const abilities_repo = new AbilityRepository();
    const characters_full = await characters_repo.getCharacters({ limit: 999, order_by: "name" });
    const all_characters = characters_full.map((char) => ({
        id: char.id,
        name: char.name
    }));

    const all_abilities = await abilities_repo.getAbilities({ limit: 999 });

    return {
        all_characters,
        all_abilities
    };
};