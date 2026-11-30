import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getBoardSectionRepository,
	getBoardPreferenceRepository,
	getBoardReadStatusRepository
} from '$lib/database/repository_factory';
import { mapToSectionResponse } from '$lib/database/mappers/board_mapper';
import {
	canViewSection,
	canEditSection,
	canDeleteSection,
	canManageModerators
} from '$lib/server/board/permissions';
import {
	validateUpdateSectionPayload,
	validateAllowedCharactersSubset
} from '$lib/server/board/validators';
import { BOARD_SECTION_TYPE, type UpdateSectionPayload } from '$lib/types/board';

/**
 * Parse and validate the section ID from route params
 */
const parseSectionId = (raw: string): number | null => {
	const id = parseInt(raw);
	if (isNaN(id) || id <= 0) {
		return null;
	}
	return id;
};

/**
 * GET /api/board/sections/[id] -- Get section detail
 */
export const GET: RequestHandler = async ({ params, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const section_id = parseSectionId(params.id);
		if (!section_id) {
			return error(400, 'ID sezione non valido');
		}

		const character_id = locals.user.id;
		const is_privileged = locals.user.is_master;
		const section_repo = getBoardSectionRepository();

		const section = await section_repo.findById(section_id);
		if (!section) {
			return error(404, 'Sezione non trovata');
		}

		// Check visibility
		const allowed_characters = await section_repo.getAllowedCharacters(section_id);
		if (!canViewSection(locals.user, allowed_characters, character_id)) {
			return error(403, 'Non autorizzato a visualizzare questa sezione');
		}

		const moderator_characters = await section_repo.getEffectiveModeratorCharacters(section_id);
		const pref_repo = getBoardPreferenceRepository();
		const read_status_repo = getBoardReadStatusRepository();

		const notifications_enabled = (await pref_repo.getSectionPreference(character_id, section_id)) ?? true;
		const unread_count = section.type === BOARD_SECTION_TYPE.MACROSECTION
			? await read_status_repo.getUnreadCountForMacrosection(character_id, section_id, is_privileged)
			: await read_status_repo.getUnreadCountForSection(character_id, section_id, is_privileged);

		// For macrosections, include subsections
		let subsections;
		if (section.type === BOARD_SECTION_TYPE.MACROSECTION) {
			const subs = await section_repo.findSubsectionsByParentId(section_id);
			subsections = [];

			for (const sub of subs) {
				const sub_allowed = await section_repo.getAllowedCharacters(sub.id);
				if (!canViewSection(locals.user, sub_allowed, character_id)) {
					continue;
				}

				const sub_moderators = await section_repo.getEffectiveModeratorCharacters(sub.id);
				const sub_unread = await read_status_repo.getUnreadCountForSection(character_id, sub.id, is_privileged);
				const sub_pref = (await pref_repo.getSectionPreference(character_id, sub.id)) ?? true;

				subsections.push(mapToSectionResponse(sub, {
					allowed_characters: sub_allowed,
					moderator_characters: sub_moderators,
					notifications_enabled: sub_pref,
					unread_count: sub_unread
				}));
			}
		}

		// For subsections, include breadcrumb
		let breadcrumb;
		if (section.type === BOARD_SECTION_TYPE.SUBSECTION && section.parent_id) {
			const parent = await section_repo.findById(section.parent_id);
			if (parent) {
				breadcrumb = {
					macrosection: { id: parent.id, title: parent.title },
					subsection: { id: section.id, title: section.title }
				};
			}
		}

		const response = mapToSectionResponse(section, {
			allowed_characters,
			moderator_characters,
			notifications_enabled,
			unread_count,
			subsections,
			breadcrumb
		});

		return json(response);
	} catch (err) {
		console.error('Error getting board section:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};

/**
 * PUT /api/board/sections/[id] -- Update a section (master/admin/moderator)
 */
export const PUT: RequestHandler = async ({ params, request, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const section_id = parseSectionId(params.id);
		if (!section_id) {
			return error(400, 'ID sezione non valido');
		}

		const section_repo = getBoardSectionRepository();
		const section = await section_repo.findById(section_id);
		if (!section) {
			return error(404, 'Sezione non trovata');
		}

		// Permission check: master/admin or effective moderator
		const character_id = locals.user.id;
		const is_privileged = locals.user.is_master;
		const section_moderator_ids = await section_repo.getModerators(section_id);
		const parent_moderator_ids = section.parent_id
			? await section_repo.getModerators(section.parent_id)
			: [];

		const body = await request.json();
		const validation = validateUpdateSectionPayload(body);
		if (!validation.valid) {
			return error(400, validation.error!);
		}

		const payload = body as UpdateSectionPayload;

		// moderator_character_ids can only be set by master/admin
		if (payload.moderator_character_ids !== undefined && !canManageModerators(locals.user)) {
			return error(403, 'Solo master e admin possono gestire i moderatori');
		}

		// For non-moderator fields, check general edit permission
		if (payload.title !== undefined || payload.allowed_character_ids !== undefined) {
			if (!canEditSection(locals.user, section_moderator_ids, parent_moderator_ids, character_id)) {
				return error(403, 'Non autorizzato a modificare questa sezione');
			}
		}

		// Validate allowed_characters subset for subsections
		if (payload.allowed_character_ids !== undefined && section.type === BOARD_SECTION_TYPE.SUBSECTION && section.parent_id) {
			const parent_allowed = await section_repo.getAllowedCharacters(section.parent_id);
			const subset_validation = validateAllowedCharactersSubset(payload.allowed_character_ids, parent_allowed);
			if (!subset_validation.valid) {
				return error(400, subset_validation.error!);
			}
		}

		// Apply title update
		if (payload.title !== undefined) {
			await section_repo.update(section_id, { title: payload.title });
		}

		// Apply allowed characters
		if (payload.allowed_character_ids !== undefined) {
			await section_repo.setAllowedCharacters(section_id, payload.allowed_character_ids);
		}

		// Apply moderators
		if (payload.moderator_character_ids !== undefined) {
			await section_repo.setModerators(section_id, payload.moderator_character_ids);
		}

		// Build response
		const updated_section = await section_repo.findById(section_id);
		if (!updated_section) {
			return error(500, 'Errore durante il recupero della sezione aggiornata');
		}

		const allowed_characters = await section_repo.getAllowedCharacters(section_id);
		const moderator_characters = await section_repo.getEffectiveModeratorCharacters(section_id);
		const pref_repo = getBoardPreferenceRepository();
		const read_status_repo = getBoardReadStatusRepository();
		const notifications_enabled = (await pref_repo.getSectionPreference(character_id, section_id)) ?? true;
		const unread_count = updated_section.type === BOARD_SECTION_TYPE.MACROSECTION
			? await read_status_repo.getUnreadCountForMacrosection(character_id, section_id, is_privileged)
			: await read_status_repo.getUnreadCountForSection(character_id, section_id, is_privileged);

		const response = mapToSectionResponse(updated_section, {
			allowed_characters,
			moderator_characters,
			notifications_enabled,
			unread_count
		});

		return json(response);
	} catch (err) {
		console.error('Error updating board section:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};

/**
 * DELETE /api/board/sections/[id] -- Delete a section (master/admin only)
 */
export const DELETE: RequestHandler = async ({ params, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		if (!canDeleteSection(locals.user)) {
			return error(403, 'Non autorizzato a eliminare sezioni');
		}

		const section_id = parseSectionId(params.id);
		if (!section_id) {
			return error(400, 'ID sezione non valido');
		}

		const section_repo = getBoardSectionRepository();
		const section = await section_repo.findById(section_id);
		if (!section) {
			return error(404, 'Sezione non trovata');
		}

		await section_repo.delete(section_id);

		return json({ success: true });
	} catch (err) {
		console.error('Error deleting board section:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
