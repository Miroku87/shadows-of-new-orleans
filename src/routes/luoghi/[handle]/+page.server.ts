import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { ChatMessageRepository } from '$lib/database/repositories/chat_message_repository';
import { CharacterPresenceRepository } from '$lib/database/repositories/character_presence_repository';
import { LocationRepository } from '$lib/database/repositories/location_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { getChatConfig } from '$config/chat_server';
import { isCharacterApproved } from '$lib/utils/character';
import { sseStore } from '$lib/server/chat/sse_store';
import { filterVisibleChatMessages } from '$lib/server/chat/message_utils';

export const load: PageServerLoad = async ({ locals, params }) => {
	// Check authentication
	if (!locals.user) {
		throw redirect(302, '/');
	}

	// Check character approval status
	const character_repo = new CharacterRepository();
	const character = await character_repo.getPrivateCharacterById(locals.user.id);

	const location_handle = params.handle;

	if (location_handle === "") {
		throw redirect(302, '/');
	}

	// Get chat configuration
	const chat_config = getChatConfig();

	// Initialize repositories
	const chat_message_repo = new ChatMessageRepository();
	const character_presence_repo = new CharacterPresenceRepository();
	const location_repo = new LocationRepository();

	// Find location by handle
	const location = await location_repo.findByHandle(location_handle);

	// Verify location exists
	if (!location) {
		throw redirect(302, '/');
	}

	// Get character ID from user
	const character_id = locals.user.id;

	// Load all data in parallel for optimal performance
	const [initial_messages, present_characters_data, all_character_presences] = await Promise.all([
		chat_message_repo.findByLocationPaginated(
			location.id,
			chat_config.messages_per_page,
			undefined,
			chat_config.history_hours
		),
		character_presence_repo.findByLocation(location.id),
		character_presence_repo.findAllByCharacter(character_id)
	]);

	// Only show characters with a live SSE connection. A disconnected character
	// keeps its DB presence record even while disconnected (persistent
	// participation), so the DB alone is not the source of truth for who is in the room.
	const connected_character_ids = new Set(
		sseStore.getActivePresenceByLocation(location.id).map((p) => p.character_id)
	);

	// Map present characters to expected format
	const present_characters = present_characters_data
		.filter((presence) => connected_character_ids.has(presence.character.id))
		.map((presence) => ({
			id: presence.character.id,
			name: presence.character.name,
			profile_thumbnail: presence.character.profile_thumbnail
		}));

	// Hide whispers that are not addressed to the current viewer before
	// passing initial messages to the client.
	const visible_initial_messages = filterVisibleChatMessages(
		initial_messages,
		character_id,
		locals.user.is_master
	);

	// Transform messages to ensure correct typing (handle nullable fields)
	const transformed_messages = visible_initial_messages.map((msg) => ({
		...msg,
		dice_rolls: msg.dice_rolls?.map((roll) => ({
			...roll,
			ability_skill_modifier: roll.ability_skill_modifier ?? 0,
			ability_skill_name: roll.ability_skill_name ?? null,
			ability_level_modifier: roll.ability_level_modifier ?? null,
			extra_modifier: roll.extra_modifier ?? 0,
			visible_for_players: roll.visible_for_players ?? true
		})),
		item_usages: msg.item_usages?.map((item) => ({
			...item,
			character_item_id: item.character_item_id ?? 0,
			quantity_used: item.quantity_used ?? 0
		})),
		whisper_recipients: msg.whisper_recipients?.map((recipient) => ({
			...recipient,
			is_master_group: recipient.is_master_group ?? false,
			recipient: recipient.recipient
				? {
					id: recipient.recipient.id,
					name: recipient.recipient.name
				}
				: undefined
		}))
	}));

	// Determine if there are more messages to load
	const has_more_messages = initial_messages.length === chat_config.messages_per_page;

	// Reverse messages array to show oldest first (database returns newest first)
	// This ensures proper ordering when new messages are appended via SSE
	const reversed_messages = transformed_messages.reverse();

	// Get name of location where character has presence in DIFFERENT location (for admin/master overlay)
	let other_location_name: string | null = null;
	const other_location_presence = all_character_presences.find(p => p.location_id !== location.id);
	if (other_location_presence) {
		const other_location = await location_repo.findById(other_location_presence.location_id);
		other_location_name = other_location?.name || null;
	}

	// Return all data for hydration
	return {
		location: location,
		max_message_length: location.max_message_length ?? chat_config.default_max_message_length,
		messages: reversed_messages,
		present_characters,
		has_more_messages,
		other_location_name
	};
};
