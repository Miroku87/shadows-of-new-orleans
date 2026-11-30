import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getBoardSectionRepository,
	getBoardThreadRepository,
	getBoardMessageRepository,
	getBoardReadStatusRepository
} from '$lib/database/repository_factory';
import { mapToThreadDetail, mapToMessageResponse } from '$lib/database/mappers/board_mapper';
import {
	canViewThread,
	canEditThread,
	canDeleteThread,
	canPinThread,
	canSetAllowedCharacters,
	isEffectiveModerator,
	getEditDenialReason
} from '$lib/server/board/permissions';
import { ROLE_MASTER, ROLE_ADMIN } from '$lib/types/character';
import { validateUpdateThreadPayload } from '$lib/server/board/validators';
import { sanitizeBoardHtml } from '$lib/server/board/html_sanitizer';
import { getBoardConfig } from '$lib/config/board_server';
import { BOARD_MESSAGES_PER_PAGE } from '$lib/config/board';
import { BOARD_SECTION_TYPE, BOARD_THREAD_STATUS } from '$lib/types/board';
import type { UpdateThreadPayload, BoardCharacterInfo } from '$lib/types/board';

/**
 * Parse and validate the thread ID from route params
 */
const parseThreadId = (raw: string): number | null => {
	const id = parseInt(raw);
	if (isNaN(id) || id <= 0) {
		return null;
	}
	return id;
};

/**
 * GET /api/board/threads/[id] -- Get thread detail with messages (marks as read)
 */
export const GET: RequestHandler = async ({ params, url, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const thread_id = parseThreadId(params.id);
		if (!thread_id) {
			return error(400, 'ID thread non valido');
		}

		const character_id = locals.user.id;
		const thread_repo = getBoardThreadRepository();
		const section_repo = getBoardSectionRepository();

		const thread = await thread_repo.findById(thread_id);
		if (!thread || thread.status === BOARD_THREAD_STATUS.DELETED) {
			return error(404, 'Thread non trovato');
		}

		// Check visibility hierarchy
		const section = await section_repo.findById(thread.section_id);
		if (!section) {
			return error(404, 'Sezione non trovata');
		}

		const section_allowed = await section_repo.getAllowedCharacters(thread.section_id);
		const thread_allowed = await thread_repo.getAllowedCharacters(thread_id);

		let macro_allowed: number[] = [];
		if (section.type === BOARD_SECTION_TYPE.SUBSECTION && section.parent_id) {
			macro_allowed = await section_repo.getAllowedCharacters(section.parent_id);
		}

		if (!canViewThread(locals.user, thread_allowed, section_allowed, macro_allowed, character_id)) {
			return error(403, 'Non autorizzato a visualizzare questo thread');
		}

		// Parse pagination
		const page = Math.max(1, parseInt(url.searchParams.get('page') ?? '1'));
		const per_page = BOARD_MESSAGES_PER_PAGE;

		// Get messages
		const message_repo = getBoardMessageRepository();
		const { messages, total_count } = await message_repo.findByThread(thread_id, page, per_page);

		// Collect all unique author IDs (messages + thread author + quoted message authors)
		const all_author_ids = new Set<number>();

		if (thread.author_character_id) {
			all_author_ids.add(thread.author_character_id);
		}
		for (const message of messages) {
			if (message.author_character_id) {
				all_author_ids.add(message.author_character_id);
			}
		}

		// Pre-fetch quoted messages to collect their author IDs too
		const quoted_message_map = new Map<number, { id: number; message_html: string; author_character_id: number | null }>();
		for (const message of messages) {
			if (message.quoted_message_id) {
				const quoted = await message_repo.findById(message.quoted_message_id);
				if (quoted) {
					quoted_message_map.set(message.quoted_message_id, {
						id: quoted.id,
						message_html: quoted.message_html,
						author_character_id: quoted.author_character_id
					});
					if (quoted.author_character_id) {
						all_author_ids.add(quoted.author_character_id);
					}
				}
			}
		}

		// Fetch all author info in one bulk call via repository
		const author_infos = await section_repo.getBoardCharacterInfoByIds([...all_author_ids]);
		const author_map = new Map<number, BoardCharacterInfo>();
		for (const info of author_infos) {
			author_map.set(info.id, info);
		}

		// Get effective moderators for the section
		const effective_moderator_ids = await section_repo.getEffectiveModerators(thread.section_id);

		// Map messages with author info and quoted messages
		const mapped_messages = [];
		for (const message of messages) {
			const author = message.author_character_id ? (author_map.get(message.author_character_id) ?? null) : null;
			const is_author_moderator = message.author_character_id
				? effective_moderator_ids.includes(message.author_character_id)
				: false;

			// Resolve quoted message from pre-fetched map
			let quoted_message;
			if (message.quoted_message_id) {
				const quoted = quoted_message_map.get(message.quoted_message_id);
				if (quoted) {
					const quoted_author = quoted.author_character_id
						? (author_map.get(quoted.author_character_id) ?? null)
						: null;

					quoted_message = {
						id: quoted.id,
						message_html: quoted.message_html,
						author: quoted_author
					};
				}
			}

			mapped_messages.push(mapToMessageResponse(message, {
				author,
				is_author_moderator,
				quoted_message
			}));
		}

		// Build breadcrumb
		let breadcrumb;
		if (section.type === BOARD_SECTION_TYPE.SUBSECTION && section.parent_id) {
			const parent = await section_repo.findById(section.parent_id);
			if (parent) {
				breadcrumb = {
					macrosection: { id: parent.id, title: parent.title },
					subsection: { id: section.id, title: section.title }
				};
			}
		} else {
			breadcrumb = {
				macrosection: { id: section.id, title: section.title }
			};
		}

		const section_mods = await section_repo.getModerators(thread.section_id);
		const parent_mods = section.parent_id ? await section_repo.getModerators(section.parent_id) : [];
		const is_moderator = locals.user.role === ROLE_MASTER || locals.user.role === ROLE_ADMIN
			|| isEffectiveModerator(character_id, section_mods, parent_mods);

		const allowed_characters = await thread_repo.getAllowedCharacters(thread_id);

		// Mark thread as read
		const read_status_repo = getBoardReadStatusRepository();
		await read_status_repo.markThreadRead(character_id, thread_id);

		const config = getBoardConfig();
		const response = mapToThreadDetail(thread, {
			messages: mapped_messages,
			breadcrumb: breadcrumb ?? {},
			is_moderator,
			allowed_characters,
			total_messages: total_count,
			page,
			per_page,
			edit_time_limit_seconds: config.edit_time_limit_seconds
		});

		return json(response);
	} catch (err) {
		console.error('Error getting board thread:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};

/**
 * PUT /api/board/threads/[id] -- Update a thread (title, message, pinned, allowed_characters)
 */
export const PUT: RequestHandler = async ({ params, request, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const thread_id = parseThreadId(params.id);
		if (!thread_id) {
			return error(400, 'ID thread non valido');
		}

		const config = getBoardConfig();
		const body = await request.json();

		const validation = validateUpdateThreadPayload(body, config.thread_title_max_length);
		if (!validation.valid) {
			return error(400, validation.error!);
		}

		const payload = body as UpdateThreadPayload;
		const character_id = locals.user.id;
		const thread_repo = getBoardThreadRepository();
		const section_repo = getBoardSectionRepository();

		const thread = await thread_repo.findById(thread_id);
		if (!thread || thread.status === BOARD_THREAD_STATUS.DELETED) {
			return error(404, 'Thread non trovato');
		}

		const section = await section_repo.findById(thread.section_id);
		if (!section) {
			return error(404, 'Sezione non trovata');
		}

		const effective_moderator_ids = await section_repo.getEffectiveModerators(thread.section_id);

		// Check edit permission for title/message changes
		if (payload.title !== undefined || payload.message !== undefined) {
			const denial_reason = getEditDenialReason(
				locals.user,
				{ author_character_id: thread.author_character_id, created_at: thread.created_at },
				character_id,
				effective_moderator_ids,
				config.edit_time_limit_seconds
			);
			if (denial_reason) {
				return error(403, denial_reason);
			}
		}

		// Check pin permission
		if (payload.is_pinned !== undefined) {
			if (!canPinThread(locals.user, character_id, effective_moderator_ids)) {
				return error(403, 'Non autorizzato a fissare/sfissare thread');
			}
		}

		// Check allowed_characters permission
		if (payload.allowed_character_ids !== undefined) {
			if (!canSetAllowedCharacters(locals.user, character_id, effective_moderator_ids)) {
				return error(403, 'Non autorizzato a modificare la visibilità del thread');
			}
		}

		// Update title and/or pin status
		const update_data: Record<string, unknown> = {};
		if (payload.title !== undefined) {
			update_data.title = payload.title.trim();
		}
		if (payload.is_pinned !== undefined) {
			update_data.is_pinned = payload.is_pinned;
			if (!payload.is_pinned) {
				update_data.pin_order = null;
			}
		}

		if (Object.keys(update_data).length > 0) {
			await thread_repo.update(thread_id, update_data);
		}

		// Update first message if message is provided
		if (payload.message !== undefined) {
			const message_repo = getBoardMessageRepository();
			const first_message = await message_repo.getFirstMessage(thread_id);
			if (first_message) {
				const sanitized_html = sanitizeBoardHtml(payload.message, config.allowed_html_tags);
				await message_repo.update(first_message.id, { message_html: sanitized_html });
			}
		}

		// Update allowed characters
		if (payload.allowed_character_ids !== undefined) {
			await thread_repo.setAllowedCharacters(thread_id, payload.allowed_character_ids);
		}

		return json({ success: true });
	} catch (err) {
		console.error('Error updating board thread:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};

/**
 * DELETE /api/board/threads/[id] -- Soft delete a thread
 */
export const DELETE: RequestHandler = async ({ params, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const thread_id = parseThreadId(params.id);
		if (!thread_id) {
			return error(400, 'ID thread non valido');
		}

		const character_id = locals.user.id;
		const thread_repo = getBoardThreadRepository();
		const section_repo = getBoardSectionRepository();
		const config = getBoardConfig();

		const thread = await thread_repo.findById(thread_id);
		if (!thread || thread.status === BOARD_THREAD_STATUS.DELETED) {
			return error(404, 'Thread non trovato');
		}

		const effective_moderator_ids = await section_repo.getEffectiveModerators(thread.section_id);

		const denial_reason = getEditDenialReason(
			locals.user,
			{ author_character_id: thread.author_character_id, created_at: thread.created_at },
			character_id,
			effective_moderator_ids,
			config.edit_time_limit_seconds
		);

		if (denial_reason) {
			return error(403, denial_reason);
		}

		await thread_repo.softDelete(thread_id);

		return json({ success: true });
	} catch (err) {
		console.error('Error deleting board thread:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
