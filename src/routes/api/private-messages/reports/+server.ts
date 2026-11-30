/**
 * API endpoint for managing message reports (admin/master only)
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrivateMessageReportRepository } from '$lib/database/repositories/private_message_report_repository';

const ROLE_ADMIN = 'admin';
const ROLE_MASTER = 'master';

/**
 * GET: List reports (admin/master only)
 */
export const GET: RequestHandler = async ({ url, locals }) => {
	if (!locals.user) {
		return error(401, 'Non autorizzato');
	}

	// Check if admin or master
	if (locals.user.role !== ROLE_ADMIN && locals.user.role !== ROLE_MASTER) {
		return error(403, 'Solo admin e master possono visualizzare le segnalazioni');
	}

	const status = url.searchParams.get('status') as any;
	const limit = parseInt(url.searchParams.get('limit') ?? '20');
	const offset = parseInt(url.searchParams.get('offset') ?? '0');

	if (isNaN(limit) || isNaN(offset) || limit < 1 || limit > 100 || offset < 0) {
		return error(400, 'Invalid pagination parameters');
	}

	try {
		const repo = new PrivateMessageReportRepository();

		// Validate status if provided
		if (status && status !== 'pending' && status !== 'reviewed' && status !== 'dismissed') {
			return error(400, 'Invalid status');
		}

		const reports = await repo.getReports({
			status,
			limit,
			offset
		});

		// Get total count
		const all_reports = status ? await repo.getReports({ status }) : await repo.getReports();
		const total = all_reports.length;

		return json({
			success: true,
			data: {
				reports,
				total,
				pagination: {
					limit,
					offset,
					total
				}
			}
		});
	} catch (err) {
		console.error('Error fetching reports:', err);
		return error(500, (err as Error).message || 'Errore interno');
	}
};
