// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import {
	mysqlTable,
	int,
	varchar,
	text,
	boolean,
	datetime,
	mysqlEnum,
	index,
	uniqueIndex,
	timestamp,
	tinyint,
	double,
} from 'drizzle-orm/mysql-core';
import { relations } from 'drizzle-orm';

// Characters table
export const characters = mysqlTable('characters', {
	id: int('id').primaryKey().autoincrement(),
	name: varchar('name', { length: 255 }).notNull(),
	password: varchar('password', { length: 255 }).notNull(),
	email: varchar('email', { length: 255 }).notNull().unique(),
	role: mysqlEnum('role', ['admin', 'player', 'master']).notNull().default('player'),
	profile_image: text('profile_image'),
	profile_thumbnail: text('profile_thumbnail'),
	race: mysqlEnum('race', ['umano', 'vampiro', 'shifter', 'gifted']).notNull().default('umano'),
	sub_race: mysqlEnum('sub_race', ['incubo', 'succube', 'ancestrale', 'ascetico', 'iena', 'lupo', 'pantera', 'naga']),
	hair_color: varchar('hair_color', { length: 255 }),
	eyes_color: varchar('eyes_color', { length: 255 }),
	height: int('height'),
	real_age: int('real_age').notNull(),
	apparent_age: int('apparent_age'),
	networth: mysqlEnum('networth', ['svantaggiato', 'borghese', 'benestante', 'facoltoso', 'magnate']).notNull().default('borghese'),
	public_background: text('public_background'),
	private_background: text('private_background'),
	public_master_notes: text('public_master_notes'),
	private_master_notes: text('private_master_notes'),
	experience: int('experience').default(0),
	available_to_play: boolean('available_to_play').default(false),
	status: mysqlEnum('status', ['draft', 'pending_approval', 'approved', 'canceled', 'deleted']).notNull().default('draft'),
	email_verified: tinyint('email_verified').notNull().default(0),
	email_verified_at: datetime('email_verified_at'),
	last_login_at: datetime('last_login_at'),
	last_xp_spent_at: datetime('last_xp_spent_at'),
	last_seen_at: datetime('last_seen_at'),
	last_active_at: datetime('last_active_at'),
	created_at: datetime('created_at').notNull(),
	updated_at: datetime('updated_at').notNull(),
}, (table) => [
	index('idx_email').on(table.email),
	index('idx_name').on(table.name),
	index('idx_race').on(table.race),
	index('idx_last_seen_at').on(table.last_seen_at)
]);

// Character skills table (normalized)
export const character_skills = mysqlTable('character_skills', {
	id: int('id').primaryKey().autoincrement(),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	skill_name: varchar('skill_name', { length: 50 }).notNull(),
	value: int('value').notNull().default(0)
}, (table) => [
	index('idx_character_id').on(table.character_id),
	index('idx_skill_name').on(table.skill_name),
	uniqueIndex('unique_char_skill').on(table.character_id, table.skill_name)
]);

// Character skills bonuses table (normalized)
export const character_skills_bonuses = mysqlTable('character_skills_bonuses', {
	id: int('id').primaryKey().autoincrement(),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	skill_name: varchar('skill_name', { length: 50 }).notNull(),
	bonus: int('bonus').notNull().default(0)
}, (table) => [
	index('idx_bonus_character_id').on(table.character_id),
	index('idx_bonus_skill_name').on(table.skill_name),
	uniqueIndex('unique_char_skill_bonus').on(table.character_id, table.skill_name)
]);

// Character items table
export const character_items = mysqlTable('character_items', {
	id: int('id').primaryKey().autoincrement(),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	name: varchar('name', { length: 255 }).notNull(),
	description: text('description'),
	quantity: int('quantity').default(1),
	is_consumable: boolean('is_consumable').default(false),
	type: mysqlEnum('type', ['weapon', 'defense', 'potion', 'common_item', 'magic_item']).notNull().default('common_item'),
}, (table) => [
	index('idx_character_id').on(table.character_id)
]);

// Character contacts table
export const character_contacts = mysqlTable('character_contacts', {
	id: int('id').primaryKey().autoincrement(),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	contact_name: varchar('contact_name', { length: 255 }),
	contact_info: text('contact_info')
}, (table) => [
	index('idx_character_id').on(table.character_id)
]);

// Character settings table
export const characters_settings = mysqlTable('characters_settings', {
	id: int('id').primaryKey().autoincrement(),
	name: varchar('name', { length: 255 }).notNull(),
	value: varchar('value', { length: 255 }).notNull(),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' })
}, (table) => [
	index('idx_character_id').on(table.character_id),
	uniqueIndex('unique_char_setting').on(table.character_id, table.name)
]);

// Abilities table
export const abilities = mysqlTable('abilities', {
	id: int('id').primaryKey().autoincrement(),
	name: varchar('name', { length: 255 }).notNull(),
	type: mysqlEnum('type', ['race_at_birth', 'race', 'common', 'flaw']).notNull(),
	use_type: mysqlEnum('use_type', ['active', 'passive']).notNull(),
	description: text('description').notNull(),
	cost: int('cost').default(0),
	is_upgradable: boolean('is_upgradable').default(true),
	duration_turns: int('duration_turns').default(0),
	duration_hours: int('duration_hours').default(0),
	duration_type: mysqlEnum('duration_type', ['combat', 'real_time']).default('combat'),
	is_active: boolean('is_active').notNull().default(true)
}, (table) => [
	index('idx_name').on(table.name),
	index('idx_type').on(table.type)
]);

// Ability races table
export const ability_races = mysqlTable('ability_races', {
	id: int('id').primaryKey().autoincrement(),
	ability_id: int('ability_id').notNull().references(() => abilities.id, { onDelete: 'cascade' }),
	race: varchar('race', { length: 50 }).notNull()
}, (table) => [
	index('idx_ability_id').on(table.ability_id),
	index('idx_race').on(table.race)
]);

// Ability sub_races table
export const ability_sub_races = mysqlTable('ability_sub_races', {
	id: int('id').primaryKey().autoincrement(),
	ability_id: int('ability_id').notNull().references(() => abilities.id, { onDelete: 'cascade' }),
	sub_race: varchar('sub_race', { length: 50 }).notNull()
}, (table) => [
	index('idx_ability_id').on(table.ability_id),
	index('idx_sub_race').on(table.sub_race)
]);

// Ability skills modified table
export const ability_skills_modified = mysqlTable('ability_skills_modified', {
	id: int('id').primaryKey().autoincrement(),
	ability_id: int('ability_id').notNull().references(() => abilities.id, { onDelete: 'cascade' }),
	skill_name: varchar('skill_name', { length: 50 }).notNull()
}, (table) => [
	index('idx_ability_id').on(table.ability_id),
	index('idx_skill_name').on(table.skill_name)
]);

// Ability requirements table
export const ability_requirements = mysqlTable('ability_requirements', {
	id: int('id').primaryKey().autoincrement(),
	ability_id: int('ability_id').notNull().references(() => abilities.id, { onDelete: 'cascade' }),
	requirement_type: mysqlEnum('requirement_type', ['skills', 'abilities']).notNull(),
	requirement_key: varchar('requirement_key', { length: 100 }),
	min_value: int('min_value')
}, (table) => [
	index('idx_ability_id').on(table.ability_id),
	index('idx_requirement_type').on(table.requirement_type)
]);

// Character abilities table (many-to-many)
export const character_abilities = mysqlTable('character_abilities', {
	id: int('id').primaryKey().autoincrement(),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	ability_id: int('ability_id').notNull().references(() => abilities.id, { onDelete: 'cascade' }),
	acquired_at: datetime('acquired_at').default(new Date()),
	level: int('level').default(1)
}, (table) => [
	index('idx_character_id').on(table.character_id),
	index('idx_ability_id').on(table.ability_id),
	uniqueIndex('unique_char_ability').on(table.character_id, table.ability_id)
]);

// Relations
export const characters_relations = relations(characters, ({ many }) => ({
	skills: many(character_skills),
	items: many(character_items),
	contacts: many(character_contacts),
	settings: many(characters_settings),
	character_abilities: many(character_abilities),
	sessions: many(sessions),
	chat_messages: many(chat_messages),
	character_presence: many(character_presence),
	location_master_notes: many(location_master_notes)
}));

export const character_skills_relations = relations(character_skills, ({ one }) => ({
	character: one(characters, {
		fields: [character_skills.character_id],
		references: [characters.id]
	})
}));

export const character_items_relations = relations(character_items, ({ one, many }) => ({
	character: one(characters, {
		fields: [character_items.character_id],
		references: [characters.id]
	}),
	item_usages: many(item_usages)
}));

export const character_contacts_relations = relations(character_contacts, ({ one }) => ({
	character: one(characters, {
		fields: [character_contacts.character_id],
		references: [characters.id]
	})
}));

export const characters_settings_relations = relations(characters_settings, ({ one }) => ({
	character: one(characters, {
		fields: [characters_settings.character_id],
		references: [characters.id]
	})
}));

export const abilities_relations = relations(abilities, ({ many }) => ({
	races: many(ability_races),
	sub_races: many(ability_sub_races),
	skills_modified: many(ability_skills_modified),
	requirements: many(ability_requirements),
	character_abilities: many(character_abilities),
	dice_rolls: many(dice_rolls)
}));

export const ability_races_relations = relations(ability_races, ({ one }) => ({
	ability: one(abilities, {
		fields: [ability_races.ability_id],
		references: [abilities.id]
	})
}));

export const ability_sub_races_relations = relations(ability_sub_races, ({ one }) => ({
	ability: one(abilities, {
		fields: [ability_sub_races.ability_id],
		references: [abilities.id]
	})
}));

export const ability_skills_modified_relations = relations(ability_skills_modified, ({ one }) => ({
	ability: one(abilities, {
		fields: [ability_skills_modified.ability_id],
		references: [abilities.id]
	})
}));

export const ability_requirements_relations = relations(ability_requirements, ({ one }) => ({
	ability: one(abilities, {
		fields: [ability_requirements.ability_id],
		references: [abilities.id]
	})
}));

export const character_abilities_relations = relations(character_abilities, ({ one }) => ({
	character: one(characters, {
		fields: [character_abilities.character_id],
		references: [characters.id]
	}),
	ability: one(abilities, {
		fields: [character_abilities.ability_id],
		references: [abilities.id]
	})
}));

// Sessions table for Lucia Auth
export const sessions = mysqlTable('sessions', {
	id: varchar('id', { length: 255 }).primaryKey(),
	userId: int('userId')
		.notNull()
		.references(() => characters.id, { onDelete: 'cascade' }),
	expiresAt: datetime('expiresAt').notNull()
}, (table) => [
	index('idx_user_id').on(table.userId),
	index('idx_expires_at').on(table.expiresAt)
]);

// Sessions relations
export const sessions_relations = relations(sessions, ({ one }) => ({
	character: one(characters, {
		fields: [sessions.userId],
		references: [characters.id]
	})
}));

// ===== CHAT SYSTEM TABLES =====

// Location groups table (neighborhoods/areas)
export const location_groups = mysqlTable('location_groups', {
	id: int('id').primaryKey().autoincrement(),
	handle: varchar('handle', { length: 255 }).notNull(),
	name: varchar('name', { length: 255 }).notNull(),
	description: text('description').notNull(),
	image_url: text('image_url'),
	map_x: double('map_x'),
	map_y: double('map_y'),
	map_zoom_target_x: double('map_zoom_target_x'),
	map_zoom_target_y: double('map_zoom_target_y'),
	map_zoom_target_scale: double('map_zoom_target_scale'),
	created_at: datetime('created_at').notNull(),
	updated_at: datetime('updated_at').notNull()
}, (table) => [
	index('idx_name').on(table.name),
	index('idx_handle').on(table.handle)
]);

// Locations table (chat rooms)
export const locations = mysqlTable('locations', {
	id: int('id').primaryKey().autoincrement(),
	location_group_id: int('location_group_id').references(() => location_groups.id, { onDelete: 'set null' }),
	handle: varchar('handle', { length: 255 }).notNull().unique(),
	name: varchar('name', { length: 255 }).notNull(),
	description: text('description').notNull(),
	image_url: text('image_url'),
	map_x: double('map_x'),
	map_y: double('map_y'),
	type: mysqlEnum('type', ['public', 'private']).notNull().default('public'),
	max_message_length: int('max_message_length').default(5000),
	created_at: datetime('created_at').notNull(),
	updated_at: datetime('updated_at').notNull()
}, (table) => [
	index('idx_location_group').on(table.location_group_id),
	index('idx_type').on(table.type),
	index('idx_name').on(table.name),
	uniqueIndex('idx_handle_unique').on(table.handle)
]);

// Chat messages table
export const chat_messages = mysqlTable('chat_messages', {
	id: int('id').primaryKey().autoincrement(),
	location_id: int('location_id').notNull().references(() => locations.id, { onDelete: 'cascade' }),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	message_type: mysqlEnum('message_type', [
		'public',
		'offgame_note',
		'whisper',
		'master_note',
		'dice_roll_only',
		'dice_roll_only_whisper'
	]).notNull(),
	message: text('message').notNull(),
	character_tag: varchar('character_tag', { length: 500 }),
	message_tag: varchar('message_tag', { length: 500 }),
	status: mysqlEnum('status', ['active', 'deleted']).notNull().default('active'),
	created_at: datetime('created_at').notNull()
}, (table) => [
	index('idx_location_created').on(table.location_id, table.created_at),
	index('idx_character_id').on(table.character_id),
	index('idx_message_type').on(table.message_type),
	index('idx_status').on(table.status)
]);

// Dice rolls table
export const dice_rolls = mysqlTable('dice_rolls', {
	id: int('id').primaryKey().autoincrement(),
	chat_message_id: int('chat_message_id').notNull().references(() => chat_messages.id, { onDelete: 'cascade' }),
	ability_id: int('ability_id').references(() => abilities.id, { onDelete: 'set null' }),
	dice_sides: int('dice_sides').notNull().default(10),
	dice_roll_result: int('dice_roll_result').notNull(),
	ability_skill_modifier: int('ability_skill_modifier').default(0),
	ability_skill_name: varchar('ability_skill_name', { length: 100 }),
	ability_level_modifier: int('ability_level_modifier'),
	extra_modifier: int('extra_modifier').default(0),
	total: int('total').notNull(),
	status: mysqlEnum('status', ['valid', 'canceled']).notNull().default('valid'),
	visible_for_players: boolean('visible_for_players').default(true),
	created_at: datetime('created_at').notNull()
}, (table) => [
	index('idx_chat_message_id').on(table.chat_message_id),
	index('idx_ability_id').on(table.ability_id),
	index('idx_status').on(table.status)
]);

// Item usages table
export const item_usages = mysqlTable('item_usages', {
	id: int('id').primaryKey().autoincrement(),
	chat_message_id: int('chat_message_id').notNull().references(() => chat_messages.id, { onDelete: 'cascade' }),
	character_item_id: int('character_item_id').references(() => character_items.id, { onDelete: 'set null' }),
	item_name: varchar('item_name', { length: 255 }).notNull(),
	quantity_used: int('quantity_used').default(1),
	created_at: datetime('created_at').notNull()
}, (table) => [
	index('idx_chat_message_id').on(table.chat_message_id),
	index('idx_character_item_id').on(table.character_item_id)
]);

// Location master notes table
export const location_master_notes = mysqlTable('location_master_notes', {
	id: int('id').primaryKey().autoincrement(),
	location_id: int('location_id').notNull().references(() => locations.id, { onDelete: 'cascade' }),
	note: text('note').notNull(),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	starts_at: datetime('starts_at').notNull(),
	expires_at: datetime('expires_at'),
	created_at: datetime('created_at').notNull()
}, (table) => [
	index('idx_location_dates').on(table.location_id, table.starts_at, table.expires_at),
	index('idx_character_id').on(table.character_id)
]);

// Character presence table
export const character_presence = mysqlTable('character_presence', {
	id: int('id').primaryKey().autoincrement(),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	location_id: int('location_id').notNull().references(() => locations.id, { onDelete: 'cascade' }),
	connection_id: varchar('connection_id', { length: 36 }),
	connected_at: datetime('connected_at'),
	is_active_participant: boolean('is_active_participant').notNull().default(false),
	last_activity_at: datetime('last_activity_at').notNull(),
	entered_at: datetime('entered_at').notNull(),
	created_at: datetime('created_at').notNull(),
	updated_at: datetime('updated_at').notNull()
}, (table) => [
	uniqueIndex('unique_char_location').on(table.character_id, table.location_id),
	index('idx_location_id').on(table.location_id),
	index('idx_last_activity').on(table.last_activity_at),
	index('idx_connection_id').on(table.connection_id)
]);

// Whisper recipients table
export const whisper_recipients = mysqlTable('whisper_recipients', {
	id: int('id').primaryKey().autoincrement(),
	chat_message_id: int('chat_message_id').notNull().references(() => chat_messages.id, { onDelete: 'cascade' }),
	recipient_character_id: int('recipient_character_id').references(() => characters.id, { onDelete: 'cascade' }),
	is_master_group: boolean('is_master_group').default(false),
	created_at: datetime('created_at').notNull()
}, (table) => [
	index('idx_chat_message_id').on(table.chat_message_id),
	index('idx_recipient_character_id').on(table.recipient_character_id),
	uniqueIndex('unique_message_recipient').on(table.chat_message_id, table.recipient_character_id)
]);

// ===== CHAT SYSTEM RELATIONS =====

export const location_groups_relations = relations(location_groups, ({ many }) => ({
	locations: many(locations)
}));

export const locations_relations = relations(locations, ({ one, many }) => ({
	location_group: one(location_groups, {
		fields: [locations.location_group_id],
		references: [location_groups.id]
	}),
	chat_messages: many(chat_messages),
	master_notes: many(location_master_notes),
	character_presence: many(character_presence)
}));

export const chat_messages_relations = relations(chat_messages, ({ one, many }) => ({
	location: one(locations, {
		fields: [chat_messages.location_id],
		references: [locations.id]
	}),
	character: one(characters, {
		fields: [chat_messages.character_id],
		references: [characters.id]
	}),
	dice_rolls: many(dice_rolls),
	item_usages: many(item_usages),
	whisper_recipients: many(whisper_recipients)
}));

export const dice_rolls_relations = relations(dice_rolls, ({ one }) => ({
	chat_message: one(chat_messages, {
		fields: [dice_rolls.chat_message_id],
		references: [chat_messages.id]
	}),
	ability: one(abilities, {
		fields: [dice_rolls.ability_id],
		references: [abilities.id]
	})
}));

export const item_usages_relations = relations(item_usages, ({ one }) => ({
	chat_message: one(chat_messages, {
		fields: [item_usages.chat_message_id],
		references: [chat_messages.id]
	}),
	character_item: one(character_items, {
		fields: [item_usages.character_item_id],
		references: [character_items.id]
	})
}));

export const location_master_notes_relations = relations(location_master_notes, ({ one }) => ({
	location: one(locations, {
		fields: [location_master_notes.location_id],
		references: [locations.id]
	}),
	creator: one(characters, {
		fields: [location_master_notes.character_id],
		references: [characters.id]
	})
}));

export const character_presence_relations = relations(character_presence, ({ one }) => ({
	character: one(characters, {
		fields: [character_presence.character_id],
		references: [characters.id]
	}),
	location: one(locations, {
		fields: [character_presence.location_id],
		references: [locations.id]
	})
}));

// Private messaging tables
export const private_message_conversations = mysqlTable('private_message_conversations', {
	id: int('id').primaryKey().autoincrement(),
	type: mysqlEnum('type', ['in_game', 'off_game']).notNull(),
	group_name: varchar('group_name', { length: 255 }),
	created_by_character_id: int('created_by_character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	created_at: datetime('created_at').notNull(),
	updated_at: datetime('updated_at').notNull()
}, (table) => [
	index('idx_type').on(table.type),
	index('idx_created_by').on(table.created_by_character_id),
	index('idx_updated_at').on(table.updated_at),
	index('idx_group_name').on(table.group_name)
]);

export const private_message_participants = mysqlTable('private_message_participants', {
	id: int('id').primaryKey().autoincrement(),
	conversation_id: int('conversation_id').notNull().references(() => private_message_conversations.id, { onDelete: 'cascade' }),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	unread_count: int('unread_count').default(0),
	last_read_at: datetime('last_read_at'),
	left_at: datetime('left_at'),
	created_at: datetime('created_at').notNull()
}, (table) => [
	uniqueIndex('unique_conversation_participant').on(table.conversation_id, table.character_id),
	index('idx_conversation_id').on(table.conversation_id),
	index('idx_character_id').on(table.character_id),
	index('idx_unread').on(table.unread_count),
	index('idx_left_at').on(table.left_at)
]);

export const private_messages = mysqlTable('private_messages', {
	id: int('id').primaryKey().autoincrement(),
	conversation_id: int('conversation_id').notNull().references(() => private_message_conversations.id, { onDelete: 'cascade' }),
	sender_character_id: int('sender_character_id').references(() => characters.id, { onDelete: 'cascade' }),
	message: text('message').notNull(),
	reply_to_message_id: int('reply_to_message_id'),
	created_at: datetime('created_at').notNull()
}, (table) => [
	index('idx_conversation_created').on(table.conversation_id, table.created_at),
	index('idx_sender').on(table.sender_character_id),
	index('idx_reply_to').on(table.reply_to_message_id)
]);

export const private_message_reports = mysqlTable('private_message_reports', {
	id: int('id').primaryKey().autoincrement(),
	message_id: int('message_id').notNull().references(() => private_messages.id, { onDelete: 'cascade' }),
	reported_by_character_id: int('reported_by_character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	reason: text('reason').notNull(),
	status: mysqlEnum('status', ['pending', 'reviewed', 'dismissed']).notNull().default('pending'),
	reviewed_by_character_id: int('reviewed_by_character_id').references(() => characters.id, { onDelete: 'set null' }),
	reviewed_at: datetime('reviewed_at'),
	notes: text('notes'),
	created_at: datetime('created_at').notNull()
}, (table) => [
	index('idx_message_id').on(table.message_id),
	index('idx_reported_by').on(table.reported_by_character_id),
	index('idx_status').on(table.status),
	index('idx_reviewed_by').on(table.reviewed_by_character_id)
]);

// Private messaging relations
export const private_message_conversations_relations = relations(private_message_conversations, ({ one, many }) => ({
	creator: one(characters, {
		fields: [private_message_conversations.created_by_character_id],
		references: [characters.id]
	}),
	participants: many(private_message_participants),
	messages: many(private_messages)
}));

export const private_message_participants_relations = relations(private_message_participants, ({ one }) => ({
	conversation: one(private_message_conversations, {
		fields: [private_message_participants.conversation_id],
		references: [private_message_conversations.id]
	}),
	character: one(characters, {
		fields: [private_message_participants.character_id],
		references: [characters.id]
	})
}));

export const private_messages_relations = relations(private_messages, ({ one, many }) => ({
	conversation: one(private_message_conversations, {
		fields: [private_messages.conversation_id],
		references: [private_message_conversations.id]
	}),
	sender: one(characters, {
		fields: [private_messages.sender_character_id],
		references: [characters.id]
	}),
	reply_to: one(private_messages, {
		fields: [private_messages.reply_to_message_id],
		references: [private_messages.id]
	}),
	reports: many(private_message_reports)
}));

export const private_message_reports_relations = relations(private_message_reports, ({ one }) => ({
	message: one(private_messages, {
		fields: [private_message_reports.message_id],
		references: [private_messages.id]
	}),
	reporter: one(characters, {
		fields: [private_message_reports.reported_by_character_id],
		references: [characters.id]
	}),
	reviewer: one(characters, {
		fields: [private_message_reports.reviewed_by_character_id],
		references: [characters.id]
	})
}));

export const whisper_recipients_relations = relations(whisper_recipients, ({ one }) => ({
	chat_message: one(chat_messages, {
		fields: [whisper_recipients.chat_message_id],
		references: [chat_messages.id]
	}),
	recipient: one(characters, {
		fields: [whisper_recipients.recipient_character_id],
		references: [characters.id]
	})
}));

// Password reset tracking table
export const password_reset_requests = mysqlTable('password_reset_requests', {
	id: int('id').primaryKey().autoincrement(),
	email: varchar('email', { length: 255 }).notNull(),
	requested_at: timestamp('requested_at').notNull().defaultNow(),
	ip_address: varchar('ip_address', { length: 45 })
}, (table) => [
	index('idx_email_requested').on(table.email, table.requested_at)
]);

// Email verification tokens table
export const email_verification_tokens = mysqlTable('email_verification_tokens', {
	id: varchar('id', { length: 255 }).primaryKey(),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	token: varchar('token', { length: 255 }).notNull().unique(),
	created_at: timestamp('created_at').notNull().defaultNow()
}, (table) => [
	index('idx_character_id').on(table.character_id),
	index('idx_token').on(table.token)
]);

// Email verification requests tracking table (for rate limiting)
export const email_verification_requests = mysqlTable('email_verification_requests', {
	id: int('id').primaryKey().autoincrement(),
	email: varchar('email', { length: 255 }).notNull(),
	requested_at: timestamp('requested_at').notNull().defaultNow(),
	ip_address: varchar('ip_address', { length: 45 })
}, (table) => [
	index('idx_email_requested').on(table.email, table.requested_at)
]);

// ===== BOARD SYSTEM TABLES =====

// Board sections (macrosections and subsections)
export const board_sections = mysqlTable('board_sections', {
	id: int('id').primaryKey().autoincrement(),
	type: mysqlEnum('type', ['macrosection', 'subsection']).notNull(),
	parent_id: int('parent_id'),
	title: varchar('title', { length: 255 }).notNull(),
	display_order: int('display_order').notNull().default(0),
	created_at: datetime('created_at').notNull(),
	updated_at: datetime('updated_at').notNull()
}, (table) => [
	index('idx_type').on(table.type),
	index('idx_parent_order').on(table.parent_id, table.display_order),
	index('idx_display_order').on(table.display_order)
]);

// Board section moderators (many-to-many)
export const board_section_moderators = mysqlTable('board_section_moderators', {
	id: int('id').primaryKey().autoincrement(),
	section_id: int('section_id').notNull().references(() => board_sections.id, { onDelete: 'cascade' }),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	created_at: datetime('created_at').notNull()
}, (table) => [
	uniqueIndex('idx_unique_section_moderator').on(table.section_id, table.character_id),
	index('idx_character_id').on(table.character_id),
	index('idx_section_id').on(table.section_id)
]);

// Board section allowed characters (many-to-many, empty = visible to all)
export const board_section_allowed_characters = mysqlTable('board_section_allowed_characters', {
	id: int('id').primaryKey().autoincrement(),
	section_id: int('section_id').notNull().references(() => board_sections.id, { onDelete: 'cascade' }),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	created_at: datetime('created_at').notNull()
}, (table) => [
	uniqueIndex('idx_unique_section_character').on(table.section_id, table.character_id),
	index('idx_character_id').on(table.character_id),
	index('idx_section_id').on(table.section_id)
]);

// Board threads
export const board_threads = mysqlTable('board_threads', {
	id: int('id').primaryKey().autoincrement(),
	section_id: int('section_id').notNull().references(() => board_sections.id, { onDelete: 'cascade' }),
	author_character_id: int('author_character_id').references(() => characters.id, { onDelete: 'set null' }),
	title: varchar('title', { length: 255 }).notNull(),
	is_pinned: boolean('is_pinned').notNull().default(false),
	pin_order: int('pin_order'),
	status: mysqlEnum('status', ['active', 'deleted']).notNull().default('active'),
	created_at: datetime('created_at').notNull(),
	updated_at: datetime('updated_at').notNull(),
	last_message_at: datetime('last_message_at').notNull()
}, (table) => [
	index('idx_section_status').on(table.section_id, table.status),
	index('idx_section_last_message').on(table.section_id, table.last_message_at),
	index('idx_section_pinned').on(table.section_id, table.is_pinned, table.pin_order),
	index('idx_author').on(table.author_character_id),
	index('idx_created').on(table.created_at)
]);

// Board thread allowed characters (many-to-many, empty = visible to all section members)
export const board_thread_allowed_characters = mysqlTable('board_thread_allowed_characters', {
	id: int('id').primaryKey().autoincrement(),
	thread_id: int('thread_id').notNull().references(() => board_threads.id, { onDelete: 'cascade' }),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	created_at: datetime('created_at').notNull()
}, (table) => [
	uniqueIndex('idx_unique_thread_character').on(table.thread_id, table.character_id),
	index('idx_character_id').on(table.character_id),
	index('idx_thread_id').on(table.thread_id)
]);

// Board messages (first message of thread + replies)
export const board_messages = mysqlTable('board_messages', {
	id: int('id').primaryKey().autoincrement(),
	thread_id: int('thread_id').notNull().references(() => board_threads.id, { onDelete: 'cascade' }),
	author_character_id: int('author_character_id').references(() => characters.id, { onDelete: 'set null' }),
	message_html: text('message_html').notNull(),
	quoted_message_id: int('quoted_message_id'),
	is_first_message: boolean('is_first_message').notNull().default(false),
	status: mysqlEnum('status', ['active', 'edited', 'deleted']).notNull().default('active'),
	created_at: datetime('created_at').notNull(),
	edited_at: datetime('edited_at'),
	deleted_at: datetime('deleted_at')
}, (table) => [
	index('idx_thread_created').on(table.thread_id, table.created_at),
	index('idx_thread_status').on(table.thread_id, table.status),
	index('idx_author').on(table.author_character_id),
	index('idx_first_message').on(table.thread_id, table.is_first_message),
	index('idx_quoted').on(table.quoted_message_id)
]);

// Board user section preferences (notification settings per user per section)
export const board_user_section_preferences = mysqlTable('board_user_section_preferences', {
	id: int('id').primaryKey().autoincrement(),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	section_id: int('section_id').notNull().references(() => board_sections.id, { onDelete: 'cascade' }),
	notifications_enabled: boolean('notifications_enabled').notNull().default(false),
	created_at: datetime('created_at').notNull(),
	updated_at: datetime('updated_at').notNull()
}, (table) => [
	uniqueIndex('idx_unique_character_section').on(table.character_id, table.section_id),
	index('idx_character_id').on(table.character_id),
	index('idx_section_enabled').on(table.section_id, table.notifications_enabled)
]);

// Board user thread preferences (notification settings per user per thread)
export const board_user_thread_preferences = mysqlTable('board_user_thread_preferences', {
	id: int('id').primaryKey().autoincrement(),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	thread_id: int('thread_id').notNull().references(() => board_threads.id, { onDelete: 'cascade' }),
	notifications_enabled: boolean('notifications_enabled').notNull().default(false),
	created_at: datetime('created_at').notNull(),
	updated_at: datetime('updated_at').notNull()
}, (table) => [
	uniqueIndex('idx_unique_character_thread').on(table.character_id, table.thread_id),
	index('idx_character_id').on(table.character_id),
	index('idx_thread_enabled').on(table.thread_id, table.notifications_enabled)
]);

// Board message read status (presence of a row = message is read)
export const board_message_read_status = mysqlTable('board_message_read_status', {
	id: int('id').primaryKey().autoincrement(),
	character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
	message_id: int('message_id').notNull().references(() => board_messages.id, { onDelete: 'cascade' }),
	thread_id: int('thread_id').notNull().references(() => board_threads.id, { onDelete: 'cascade' }),
	read_at: datetime('read_at').notNull(),
	created_at: datetime('created_at').notNull()
}, (table) => [
	uniqueIndex('idx_unique_character_message').on(table.character_id, table.message_id),
	index('idx_character_thread').on(table.character_id, table.thread_id),
	index('idx_thread_character').on(table.thread_id, table.character_id),
	index('idx_read_at').on(table.read_at)
]);

// ===== BOARD SYSTEM RELATIONS =====

export const board_sections_relations = relations(board_sections, ({ one, many }) => ({
	parent: one(board_sections, {
		fields: [board_sections.parent_id],
		references: [board_sections.id],
		relationName: 'section_parent'
	}),
	subsections: many(board_sections, { relationName: 'section_parent' }),
	moderators: many(board_section_moderators),
	allowed_characters: many(board_section_allowed_characters),
	threads: many(board_threads),
	user_preferences: many(board_user_section_preferences)
}));

export const board_section_moderators_relations = relations(board_section_moderators, ({ one }) => ({
	section: one(board_sections, {
		fields: [board_section_moderators.section_id],
		references: [board_sections.id]
	}),
	character: one(characters, {
		fields: [board_section_moderators.character_id],
		references: [characters.id]
	})
}));

export const board_section_allowed_characters_relations = relations(board_section_allowed_characters, ({ one }) => ({
	section: one(board_sections, {
		fields: [board_section_allowed_characters.section_id],
		references: [board_sections.id]
	}),
	character: one(characters, {
		fields: [board_section_allowed_characters.character_id],
		references: [characters.id]
	})
}));

export const board_threads_relations = relations(board_threads, ({ one, many }) => ({
	section: one(board_sections, {
		fields: [board_threads.section_id],
		references: [board_sections.id]
	}),
	author: one(characters, {
		fields: [board_threads.author_character_id],
		references: [characters.id]
	}),
	messages: many(board_messages),
	allowed_characters: many(board_thread_allowed_characters),
	user_preferences: many(board_user_thread_preferences)
}));

export const board_thread_allowed_characters_relations = relations(board_thread_allowed_characters, ({ one }) => ({
	thread: one(board_threads, {
		fields: [board_thread_allowed_characters.thread_id],
		references: [board_threads.id]
	}),
	character: one(characters, {
		fields: [board_thread_allowed_characters.character_id],
		references: [characters.id]
	})
}));

export const board_messages_relations = relations(board_messages, ({ one, many }) => ({
	thread: one(board_threads, {
		fields: [board_messages.thread_id],
		references: [board_threads.id]
	}),
	author: one(characters, {
		fields: [board_messages.author_character_id],
		references: [characters.id]
	}),
	quoted_message: one(board_messages, {
		fields: [board_messages.quoted_message_id],
		references: [board_messages.id],
		relationName: 'message_quote'
	}),
	quotes: many(board_messages, { relationName: 'message_quote' }),
	read_statuses: many(board_message_read_status)
}));

export const board_user_section_preferences_relations = relations(board_user_section_preferences, ({ one }) => ({
	character: one(characters, {
		fields: [board_user_section_preferences.character_id],
		references: [characters.id]
	}),
	section: one(board_sections, {
		fields: [board_user_section_preferences.section_id],
		references: [board_sections.id]
	})
}));

export const board_user_thread_preferences_relations = relations(board_user_thread_preferences, ({ one }) => ({
	character: one(characters, {
		fields: [board_user_thread_preferences.character_id],
		references: [characters.id]
	}),
	thread: one(board_threads, {
		fields: [board_user_thread_preferences.thread_id],
		references: [board_threads.id]
	})
}));

export const board_message_read_status_relations = relations(board_message_read_status, ({ one }) => ({
	character: one(characters, {
		fields: [board_message_read_status.character_id],
		references: [characters.id]
	}),
	message: one(board_messages, {
		fields: [board_message_read_status.message_id],
		references: [board_messages.id]
	}),
	thread: one(board_threads, {
		fields: [board_message_read_status.thread_id],
		references: [board_threads.id]
	})
}));

// Weather records table
export const weather_records = mysqlTable('weather_records', {
	id: int('id').primaryKey().autoincrement(),
	weather_code: int('weather_code').notNull(),
	temperature: double('temperature').notNull(),
	apparent_temperature: double('apparent_temperature').notNull(),
	wind_speed: double('wind_speed').notNull(),
	is_day: boolean('is_day'),
	moon_phase: double('moon_phase').notNull(),
	is_override: boolean('is_override').notNull().default(false),
	recorded_at: datetime('recorded_at').notNull(),
	created_at: datetime('created_at').notNull(),
}, (table) => [
	index('idx_weather_recorded_at').on(table.recorded_at),
	index('idx_weather_override').on(table.recorded_at, table.is_override),
]);

// ===== ADMIN SYSTEM TABLES =====

// Login lock table for temporary login restrictions
export const login_lock = mysqlTable('login_lock', {
	id: int('id').primaryKey().autoincrement(),
	is_active: tinyint('is_active').notNull().default(0),
	allow_masters: tinyint('allow_masters').notNull().default(0),
	allowed_character_ids: text('allowed_character_ids'),
	start_at: datetime('start_at').notNull(),
	reopen_at: datetime('reopen_at'),
	locked_by: int('locked_by').notNull().references(() => characters.id),
	created_at: datetime('created_at').notNull(),
});

// Wild magic effects table (d100 results)
export const wild_magic_effects = mysqlTable('wild_magic_effects', {
	id: int('id').primaryKey().autoincrement(),
	roll_number: int('roll_number').notNull().unique(),
	description: text('description').notNull(),
	created_at: datetime('created_at').notNull(),
	updated_at: datetime('updated_at').notNull()
});