// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

// Export database connection
export { database_connection, type DatabaseConfig } from './connection';

// Export schema definitions
export * from './schema';

// Export repositories
export { CharacterRepository } from './repositories/character_repository';
export { AbilityRepository } from './repositories/ability_repository';
export { SettingsRepository } from './repositories/settings_repository';
export { LocationRepository } from './repositories/location_repository';
export { LocationMasterNoteRepository } from './repositories/location_master_note_repository';
export { BoardSectionRepository } from './repositories/board_section_repository';
export { WeatherRepository } from './repositories/weather_repository';

// Export repository factory
export { getAbilityRepository, getCharacterRepository, getBoardSectionRepository, getWeatherRepository } from './repository_factory';

// Export mappers
export * from './mappers/character_mapper';
export { mapToFullAbility, mapToFullAbilities, type AbilityWithRelations } from './mappers/ability_mapper';
export { mapDbRowsToSettings, mapSettingsToDbRows } from './mappers/settings_mapper';
export { mapToSectionResponse, mapToCharacterInfo } from './mappers/board_mapper';

// Re-export Drizzle types for convenience
export type { InferSelectModel, InferInsertModel } from 'drizzle-orm';