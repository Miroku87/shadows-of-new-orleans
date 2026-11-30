/**
 * API endpoint for reporting private messages
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrivateMessageRepository } from '$lib/database/repositories/private_message_repository';
import { PrivateMessageReportRepository } from '$lib/database/repositories/private_message_report_repository';
import { MIN_REPORT_REASON_LENGTH, MAX_REPORT_REASON_LENGTH } from '$lib/config/private_messaging';

/**
 * POST: Report a message
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		return error(401, 'Non autorizzato');
	}

	const message_id = parseInt(params.id);
	if (isNaN(message_id)) {
		return error(400, 'Invalid message ID');
	}

	try {
		const body = await request.json();

		if (!body.reason || typeof body.reason !== 'string') {
			return error(400, 'Reason is required');
		}

		if (
			body.reason.length < MIN_REPORT_REASON_LENGTH ||
			body.reason.length > MAX_REPORT_REASON_LENGTH
		) {
			return error(
				400,
				`Reason must be between ${MIN_REPORT_REASON_LENGTH} and ${MAX_REPORT_REASON_LENGTH} characters`
			);
		}

		const pm_repo = new PrivateMessageRepository();
		const report_repo = new PrivateMessageReportRepository();

		// Check if user has already reported this message and get message data
		const has_reported = await report_repo.hasReported(message_id, locals.user.id);
		if (has_reported) {
			return error(400, 'Hai già segnalato questo messaggio');
		}

		// Create report (this will check if message exists and validate)
		const report = await report_repo.createReport({
			message_id,
			reported_by_character_id: locals.user.id,
			reason: body.reason
		});

		return json(
			{
				success: true,
				data: report,
				message: 'Messaggio segnalato. Grazie per la segnalazione.'
			},
			{ status: 201 }
		);
	} catch (err) {
		console.error('Error reporting message:', err);
		const error_msg = (err as Error).message;

		if (
			error_msg.includes('already reported') ||
			error_msg.includes('own messages') ||
			error_msg.includes('not found')
		) {
			return error(400, error_msg);
		}

		return error(500, error_msg || 'Errore interno');
	}
};
