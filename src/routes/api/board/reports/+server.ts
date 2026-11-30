import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getBoardThreadRepository,
	getBoardMessageRepository,
	getBoardSectionRepository
} from '$lib/database/repository_factory';
import { validateReportPayload } from '$lib/server/board/validators';
import { sanitizeBoardHtml } from '$lib/server/board/html_sanitizer';
import { getBoardConfig } from '$lib/config/board_server';
import { BOARD_MESSAGE_STATUS, BOARD_THREAD_STATUS } from '$lib/types/board';
import type { ReportPayload } from '$lib/types/board';

/**
 * POST /api/board/reports -- Report a message (creates a thread in the reports section)
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	try {
		if (!locals.user || !locals.session) {
			return error(401, 'Non autorizzato');
		}

		const body = await request.json();
		const validation = validateReportPayload(body);
		if (!validation.valid) {
			return error(400, validation.error!);
		}

		const payload = body as ReportPayload;
		const character_id = locals.user.id;
		const config = getBoardConfig();

		if (!config.reports_section_id) {
			return error(500, 'Sezione segnalazioni non configurata');
		}

		// Verify the reports section exists
		const section_repo = getBoardSectionRepository();
		const reports_section = await section_repo.findById(config.reports_section_id);
		if (!reports_section) {
			return error(500, 'Sezione segnalazioni non trovata');
		}

		// Verify the reported message exists
		const message_repo = getBoardMessageRepository();
		const reported_message = await message_repo.findById(payload.message_id);
		if (!reported_message || reported_message.status === BOARD_MESSAGE_STATUS.DELETED) {
			return error(404, 'Messaggio segnalato non trovato');
		}

		// Get thread info for context
		const thread_repo = getBoardThreadRepository();
		const source_thread = await thread_repo.findById(reported_message.thread_id);
		if (!source_thread || source_thread.status === BOARD_THREAD_STATUS.DELETED) {
			return error(404, 'Thread del messaggio segnalato non trovato');
		}

		// Get reporter and reported author names via repository
		const reporter_name = await section_repo.getBoardCharacterNameById(character_id) ?? `Character #${character_id}`;

		let reported_author_name = 'Sconosciuto';
		if (reported_message.author_character_id) {
			reported_author_name = await section_repo.getBoardCharacterNameById(reported_message.author_character_id) ?? 'Sconosciuto';
		}

		// Build report thread title and content
		const report_title = `Segnalazione: messaggio di ${reported_author_name} in "${source_thread.title}"`;
		const reason_html = payload.reason
			? `<p><strong>Motivo:</strong> ${sanitizeBoardHtml(payload.reason, config.allowed_html_tags)}</p>`
			: '';

		const report_html = [
			`<p><strong>Segnalato da:</strong> ${reporter_name}</p>`,
			`<p><strong>Thread originale:</strong> ${source_thread.title} (ID: ${source_thread.id})</p>`,
			`<p><strong>Autore messaggio:</strong> ${reported_author_name}</p>`,
			reason_html,
			'<hr>',
			'<blockquote>',
			reported_message.message_html,
			'</blockquote>'
		].filter(Boolean).join('\n');

		// Create the report thread in the reports section
		const report_thread = await thread_repo.create({
			section_id: config.reports_section_id,
			author_character_id: character_id,
			title: report_title.substring(0, config.thread_title_max_length),
			message_html: report_html
		});

		if (!report_thread) {
			return error(500, 'Errore durante la creazione della segnalazione');
		}

		return json({ success: true, thread_id: report_thread.id }, { status: 201 });
	} catch (err) {
		console.error('Error creating board report:', err);
		return error(500, (err as Error).message || 'Errore interno del server');
	}
};
