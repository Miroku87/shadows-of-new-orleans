import { CharacterRepository, SettingsRepository } from '$lib/database/index';
import { getWeatherForCurrentHour } from '$lib/server/weather_service';
import { APP_VERSION } from '$env/static/private';

export const load = async ({ locals }) => {
    if (!locals.user) return { app_version: APP_VERSION || '0.0.0' };

    const character_repo = new CharacterRepository();
    const settings_repo = new SettingsRepository();

    const [current_character, settings, weather] = await Promise.all([
        character_repo.getPrivateCharacterById(locals.user.id),
        settings_repo.getSettingsByCharacterId(locals.user.id),
        getWeatherForCurrentHour(),
    ]);

    return {
        app_version: APP_VERSION || '0.0.0',
        current_character,
        settings,
        weather,
        session: locals.session ? {
            ...locals.session,
            userId: locals.session.userId.toString()
        } : null,
        user: locals.user ? {
            ...locals.user,
            id: locals.user.id.toString()
        } : null
    };
};
