import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getBoardSectionRepository,
	getBoardPreferenceRepository,
	getBoardReadStatusRepository
} from '$lib/database/repository_factory';
import { mapToSectionResponse } from '$lib/database/mappers/board_mapper';
import { canCreateSection, canViewSection } from '$lib/server/board/permissions';
import { validateCreateSectionPayload, validateAllowedCharactersSubset } from '$lib/server/board/validators';
import { BOARD_SECTION_TYPE, type CreateSectionPayload } from '$lib/types/board';

/**
 * GET /api/board/sections -- List all sections with structure, unread counts and preferences
 */
export const GET: RequestHandler = async ({ locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const character_id = locals.user.id;
		const is_privileged = locals.user.is_master;
		const section_repo = getBoardSectionRepository();
		const pref_repo = getBoardPreferenceRepository();
		const read_status_repo = getBoardReadStatusRepository();

		// Fetch all sections
		const all_sections = await section_repo.findAll();
		const macrosections = all_sections.filter(s => s.type === BOARD_SECTION_TYPE.MACROSECTION);
		const subsections = all_sections.filter(s => s.type === BOARD_SECTION_TYPE.SUBSECTION);

		// Fetch all section IDs for bulk operations
		const all_section_ids = all_sections.map(s => s.id);

		// Bulk fetch preferences
		const preferences = await pref_repo.getBulkSectionPreferences(character_id, all_section_ids);

		// Build response -- macro sections with nested subsections
		const response = [];

		for (const macro of macrosections) {
			const macro_allowed = await section_repo.getAllowedCharacters(macro.id);

			if (!canViewSection(locals.user, macro_allowed, character_id)) {
				continue;
			}

			const macro_moderators = await section_repo.getEffectiveModeratorCharacters(macro.id);
			const macro_unread = await read_status_repo.getUnreadCountForMacrosection(character_id, macro.id, is_privileged);
			const macro_pref = preferences.get(macro.id) ?? true;

			// Build subsections
			const macro_subsections = subsections.filter(s => s.parent_id === macro.id);
			const mapped_subsections = [];

			for (const sub of macro_subsections) {
				const sub_allowed = await section_repo.getAllowedCharacters(sub.id);

				if (!canViewSection(locals.user, sub_allowed, character_id)) {
					continue;
				}

				const sub_moderators = await section_repo.getEffectiveModeratorCharacters(sub.id);
				const sub_unread = await read_status_repo.getUnreadCountForSection(character_id, sub.id, is_privileged);
				const sub_pref = preferences.get(sub.id) ?? true;

				mapped_subsections.push(mapToSectionResponse(sub, {
					allowed_characters: sub_allowed,
					moderator_characters: sub_moderators,
					notifications_enabled: sub_pref,
					unread_count: sub_unread
				}));
			}

			response.push(mapToSectionResponse(macro, {
				allowed_characters: macro_allowed,
				moderator_characters: macro_moderators,
				notifications_enabled: macro_pref,
				unread_count: macro_unread,
				subsections: mapped_subsections
			}));
		}

		return json(response);
	} catch (err) {
		console.error('Error listing board sections:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};

/**
 * POST /api/board/sections -- Create a new section (master/admin only)
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		if (!canCreateSection(locals.user)) {
			return error(403, 'Non autorizzato a creare sezioni');
		}

		const body = await request.json();

		// Validate payload
		const validation = validateCreateSectionPayload(body);
		if (!validation.valid) {
			return error(400, validation.error!);
		}

		const payload = body as CreateSectionPayload;
		const section_repo = getBoardSectionRepository();

		// For subsections, validate parent exists and is a macrosection
		if (payload.type === BOARD_SECTION_TYPE.SUBSECTION) {
			const parent = await section_repo.findById(payload.parent_id!);
			if (!parent) {
				return error(404, 'Sezione padre non trovata');
			}
			if (parent.type !== BOARD_SECTION_TYPE.MACROSECTION) {
				return error(400, 'Il padre deve essere una macro sezione');
			}

			// Validate allowed_characters subset
			if (payload.allowed_character_ids && payload.allowed_character_ids.length > 0) {
				const parent_allowed = await section_repo.getAllowedCharacters(parent.id);
				const subset_validation = validateAllowedCharactersSubset(payload.allowed_character_ids, parent_allowed);
				if (!subset_validation.valid) {
					return error(400, subset_validation.error!);
				}
			}
		}

		// Create the section
		const section = await section_repo.create({
			type: payload.type,
			parent_id: payload.parent_id ?? null,
			title: payload.title
		});

		if (!section) {
			return error(500, 'Errore durante la creazione della sezione');
		}

		// Set allowed characters if provided
		if (payload.allowed_character_ids && payload.allowed_character_ids.length > 0) {
			await section_repo.setAllowedCharacters(section.id, payload.allowed_character_ids);
		}

		// Set moderators if provided
		if (payload.moderator_character_ids && payload.moderator_character_ids.length > 0) {
			await section_repo.setModerators(section.id, payload.moderator_character_ids);
		}

		// Set notification preference if provided
		if (payload.notifications_enabled !== undefined) {
			const pref_repo = getBoardPreferenceRepository();
			await pref_repo.setSectionPreference(locals.user.id, section.id, payload.notifications_enabled);
		}

		// Build response
		const allowed_characters = await section_repo.getAllowedCharacters(section.id);
		const moderator_characters = await section_repo.getEffectiveModeratorCharacters(section.id);
		const pref_repo = getBoardPreferenceRepository();
		const notifications_enabled = (await pref_repo.getSectionPreference(locals.user.id, section.id)) ?? true;

		const response = mapToSectionResponse(section, {
			allowed_characters,
			moderator_characters,
			notifications_enabled,
			unread_count: 0
		});

		return json(response, { status: 201 });
	} catch (err) {
		console.error('Error creating board section:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
