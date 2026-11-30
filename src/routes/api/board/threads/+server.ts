import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getBoardSectionRepository,
	getBoardThreadRepository,
	getBoardMessageRepository,
	getBoardPreferenceRepository,
	getBoardReadStatusRepository
} from '$lib/database/repository_factory';
import { mapToThreadListItem } from '$lib/database/mappers/board_mapper';
import { canViewSection, canViewThread, canPinThread, canSetAllowedCharacters } from '$lib/server/board/permissions';
import { validateCreateThreadPayload } from '$lib/server/board/validators';
import { sanitizeBoardHtml } from '$lib/server/board/html_sanitizer';
import { getBoardConfig } from '$lib/config/board_server';
import { BOARD_DEFAULT_THREADS_PER_PAGE, BOARD_THREADS_PER_PAGE_OPTIONS } from '$lib/config/board';
import { BOARD_SECTION_TYPE, BOARD_SSE_EVENT, type CreateThreadPayload, type BoardCharacterInfo, type BoardSSENewMessageData } from '$lib/types/board';
import { boardSSEStore } from '$lib/server/board/sse_store';
import { getVisibleRecipientIds } from '$lib/server/board/notification_recipients';

/**
 * GET /api/board/threads -- List threads in a section (paginated, with search)
 */
export const GET: RequestHandler = async ({ url, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const section_id = parseInt(url.searchParams.get('section_id') ?? '');
		if (isNaN(section_id) || section_id <= 0) {
			return error(400, 'section_id is required and must be a positive integer');
		}

		const character_id = locals.user.id;
		const section_repo = getBoardSectionRepository();

		// Verify section exists
		const section = await section_repo.findById(section_id);
		if (!section) {
			return error(404, 'Sezione non trovata');
		}

		// Check section visibility
		const section_allowed = await section_repo.getAllowedCharacters(section_id);
		if (!canViewSection(locals.user, section_allowed, character_id)) {
			return error(403, 'Non autorizzato a visualizzare questa sezione');
		}

		// Check macro section visibility if subsection
		let macro_allowed: number[] = [];
		if (section.type === BOARD_SECTION_TYPE.SUBSECTION && section.parent_id) {
			macro_allowed = await section_repo.getAllowedCharacters(section.parent_id);
			if (!canViewSection(locals.user, macro_allowed, character_id)) {
				return error(403, 'Non autorizzato a visualizzare questa sezione');
			}
		}

		// Parse pagination and search params
		const page = Math.max(1, parseInt(url.searchParams.get('page') ?? '1'));
		const per_page_param = parseInt(url.searchParams.get('per_page') ?? String(BOARD_DEFAULT_THREADS_PER_PAGE));
		const per_page = (BOARD_THREADS_PER_PAGE_OPTIONS as readonly number[]).includes(per_page_param)
			? per_page_param
			: BOARD_DEFAULT_THREADS_PER_PAGE;
		const search = url.searchParams.get('search') || undefined;

		const thread_repo = getBoardThreadRepository();
		const pref_repo = getBoardPreferenceRepository();
		const read_status_repo = getBoardReadStatusRepository();

		const { threads, total_count } = await thread_repo.findBySection(section_id, {
			page,
			per_page,
			search
		});

		// Filter by thread-level visibility
		const visible_threads = [];
		for (const thread of threads) {
			const thread_allowed = await thread_repo.getAllowedCharacters(thread.id);
			if (canViewThread(locals.user, thread_allowed, section_allowed, macro_allowed, character_id)) {
				visible_threads.push(thread);
			}
		}

		// Fetch author info in bulk via repository
		const author_ids = [...new Set(visible_threads.map(t => t.author_character_id).filter((id): id is number => id !== null))];
		const author_infos = await section_repo.getBoardCharacterInfoByIds(author_ids);
		const author_map = new Map<number, BoardCharacterInfo>();
		for (const info of author_infos) {
			author_map.set(info.id, info);
		}

		// Fetch unread counts in bulk
		const thread_ids = visible_threads.map(t => t.id);
		const unread_counts = await read_status_repo.getBulkThreadUnreadCounts(character_id, thread_ids);

		// Build response
		const message_repo = getBoardMessageRepository();
		const mapped_threads = [];

		for (const thread of visible_threads) {
			const author = thread.author_character_id ? (author_map.get(thread.author_character_id) ?? null) : null;
			const unread_count = unread_counts.get(thread.id) ?? 0;
			const notifications_enabled = await pref_repo.getEffectiveThreadNotification(character_id, thread.id);

			// Get last message preview (stripped HTML, truncated)
			const { messages: last_messages } = await message_repo.findByThread(thread.id, 1, 1);
			const last_message_preview = last_messages.length > 0
				? last_messages[0].message_html.replace(/<[^>]*>/g, '').substring(0, 100)
				: null;

			mapped_threads.push(mapToThreadListItem(thread, {
				author,
				unread_count,
				last_message_preview,
				notifications_enabled
			}));
		}

		return json({
			threads: mapped_threads,
			total_count,
			page,
			per_page
		});
	} catch (err) {
		console.error('Error listing board threads:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};

/**
 * POST /api/board/threads -- Create a new thread
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const config = getBoardConfig();
		const body = await request.json();

		// Validate payload
		const validation = validateCreateThreadPayload(body, config.thread_title_max_length);
		if (!validation.valid) {
			return error(400, validation.error!);
		}

		const payload = body as CreateThreadPayload;
		const character_id = locals.user.id;
		const section_repo = getBoardSectionRepository();

		// Verify section exists
		const section = await section_repo.findById(payload.section_id);
		if (!section) {
			return error(404, 'Sezione non trovata');
		}

		// Check section visibility
		const section_allowed = await section_repo.getAllowedCharacters(payload.section_id);
		if (!canViewSection(locals.user, section_allowed, character_id)) {
			return error(403, 'Non autorizzato a visualizzare questa sezione');
		}

		// Check macro section visibility if subsection
		let macro_allowed: number[] = [];
		if (section.type === BOARD_SECTION_TYPE.SUBSECTION && section.parent_id) {
			macro_allowed = await section_repo.getAllowedCharacters(section.parent_id);
			if (!canViewSection(locals.user, macro_allowed, character_id)) {
				return error(403, 'Non autorizzato a visualizzare questa sezione');
			}
		}

		// Pin permission check
		if (payload.is_pinned) {
			const effective_moderator_ids = await section_repo.getEffectiveModerators(payload.section_id);
			if (!canPinThread(locals.user, character_id, effective_moderator_ids)) {
				return error(403, 'Non autorizzato a fissare thread');
			}
		}

		// Allowed characters permission check
		if (payload.allowed_character_ids && payload.allowed_character_ids.length > 0) {
			const effective_moderator_ids = await section_repo.getEffectiveModerators(payload.section_id);
			if (!canSetAllowedCharacters(locals.user, character_id, effective_moderator_ids)) {
				return error(403, 'Non autorizzato a impostare la visibilità del thread');
			}
		}

		// Sanitize HTML
		const sanitized_html = sanitizeBoardHtml(payload.message, config.allowed_html_tags);

		// Create thread
		const thread_repo = getBoardThreadRepository();
		const thread = await thread_repo.create({
			section_id: payload.section_id,
			author_character_id: character_id,
			title: payload.title.trim(),
			message_html: sanitized_html,
			is_pinned: payload.is_pinned
		});

		if (!thread) {
			return error(500, 'Errore durante la creazione del thread');
		}

		// Set allowed characters if provided
		if (payload.allowed_character_ids && payload.allowed_character_ids.length > 0) {
			await thread_repo.setAllowedCharacters(thread.id, payload.allowed_character_ids);
		}

		// Set notification preference if provided
		if (payload.notifications_enabled !== undefined) {
			const pref_repo = getBoardPreferenceRepository();
			await pref_repo.setThreadPreference(character_id, thread.id, payload.notifications_enabled);
		}

		// Mark the first message as read for the author
		const message_repo = getBoardMessageRepository();
		const first_message = await message_repo.getFirstMessage(thread.id);
		if (first_message) {
			const read_status_repo = getBoardReadStatusRepository();
			await read_status_repo.markMessageRead(character_id, first_message.id, thread.id);
		}

		// Broadcast SSE new_message event to connected characters who can view the thread
		const author_info = (await section_repo.getBoardCharacterInfoByIds([character_id]))[0] ?? null;
		const message_preview = sanitized_html.replace(/<[^>]*>/g, '').substring(0, 100);

		const sse_data: BoardSSENewMessageData = {
			thread_id: thread.id,
			thread_title: thread.title,
			section_id: payload.section_id,
			message_id: first_message?.id ?? 0,
			author: author_info,
			message_preview
		};

		// A new thread's visibility is defined by the allowed characters just set on it
		const thread_allowed = payload.allowed_character_ids ?? [];
		const recipient_ids = await getVisibleRecipientIds(character_id, {
			thread_allowed,
			section_allowed,
			macro_allowed
		});

		if (recipient_ids.length > 0) {
			boardSSEStore.broadcastToCharacters(
				recipient_ids,
				BOARD_SSE_EVENT.NEW_MESSAGE,
				sse_data as unknown as Record<string, unknown>
			).catch((err: Error) => {
				console.error('Error broadcasting board new thread SSE:', err);
			});
		}

		return json({ id: thread.id, title: thread.title }, { status: 201 });
	} catch (err) {
		console.error('Error creating board thread:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
