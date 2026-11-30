/**
 * API endpoint for updating message report status (admin/master only)
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrivateMessageReportRepository } from '$lib/database/repositories/private_message_report_repository';

const ROLE_ADMIN = 'admin';
const ROLE_MASTER = 'master';

/**
 * PUT: Update report status and add notes
 */
export const PUT: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		return error(401, 'Non autorizzato');
	}

	// Check if admin or master
	if (locals.user.role !== ROLE_ADMIN && locals.user.role !== ROLE_MASTER) {
		return error(403, 'Solo admin e master possono aggiornare le segnalazioni');
	}

	const report_id = parseInt(params.id);
	if (isNaN(report_id)) {
		return error(400, 'Invalid report ID');
	}

	try {
		const body = await request.json();

		// Validate status
		if (!body.status || (body.status !== 'reviewed' && body.status !== 'dismissed')) {
			return error(400, 'Status must be "reviewed" or "dismissed"');
		}

		// Validate notes if provided
		if (body.notes && typeof body.notes !== 'string') {
			return error(400, 'Notes must be a string');
		}

		const repo = new PrivateMessageReportRepository();

		// Check if report exists
		const existing_report = await repo.getReportById(report_id);
		if (!existing_report) {
			return error(404, 'Report not found');
		}

		// Check if already reviewed
		if (existing_report.status !== 'pending') {
			return error(400, `Report is already ${existing_report.status}`);
		}

		// Update report
		const updated_report = await repo.updateReportStatus(
			report_id,
			locals.user.id,
			body.status,
			body.notes
		);

		return json({
			success: true,
			data: updated_report
		});
	} catch (err) {
		console.error('Error updating report:', err);
		return error(500, (err as Error).message || 'Errore interno');
	}
};
