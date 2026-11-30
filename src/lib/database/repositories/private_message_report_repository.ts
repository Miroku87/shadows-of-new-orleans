/**
 * Repository for private message reports
 */

import { database_connection } from '../connection';
import { private_message_reports, private_messages, characters } from '../schema';
import { eq, desc, and } from 'drizzle-orm';
import type { MessageReport, ReportStatus } from '$lib/types/private_messages';
import { mapToMinimalCharacter } from '../mappers/private_message_mapper';

/**
 * Repository for managing message reports and moderation
 */
export class PrivateMessageReportRepository {
	private db = database_connection.getDB();

	/**
	 * Create a new report
	 */
	async createReport(data: {
		message_id: number;
		reported_by_character_id: number;
		reason: string;
	}): Promise<MessageReport> {
		// Validate inputs
		if (!data.reason || data.reason.trim().length === 0) {
			throw new Error('Reason is required');
		}

		// Check if message exists
		const message = await this.db
			.select()
			.from(private_messages)
			.where(eq(private_messages.id, data.message_id))
			.limit(1);

		if (!message.length) {
			throw new Error('Message not found');
		}

		// Check if user is trying to report own message
		if (message[0].sender_character_id === data.reported_by_character_id) {
			throw new Error('Cannot report your own messages');
		}

		// Check for duplicate report
		const existing = await this.db
			.select()
			.from(private_message_reports)
			.where(
				and(
					eq(private_message_reports.message_id, data.message_id),
					eq(private_message_reports.reported_by_character_id, data.reported_by_character_id),
					eq(private_message_reports.status, 'pending')
				)
			)
			.limit(1);

		if (existing.length) {
			throw new Error('You have already reported this message');
		}

		// Create report
		await this.db.insert(private_message_reports).values({
			message_id: data.message_id,
			reported_by_character_id: data.reported_by_character_id,
			reason: data.reason,
			status: 'pending',
			created_at: new Date()
		});

		// Fetch the most recent report for this user/message combination
		const reports = await this.db.select().from(private_message_reports)
			.where(and(
				eq(private_message_reports.message_id, data.message_id),
				eq(private_message_reports.reported_by_character_id, data.reported_by_character_id)
			))
			.orderBy(desc(private_message_reports.created_at))
			.limit(1);

		if (!reports[0]) throw new Error('Failed to create report');

		// Fetch and return
		return (await this.getReportById(reports[0].id))!;
	}

	/**
	 * Get report by ID
	 */
	async getReportById(report_id: number): Promise<MessageReport | null> {
		const report = await this.db
			.select()
			.from(private_message_reports)
			.where(eq(private_message_reports.id, report_id))
			.limit(1);

		if (!report.length) {
			return null;
		}

		return await this.mapReport(report[0]);
	}

	/**
	 * Get all pending reports (admin/master only)
	 */
	async getPendingReports(options: { limit?: number; offset?: number } = {}): Promise<MessageReport[]> {
		const limit = options.limit ?? 20;
		const offset = options.offset ?? 0;

		const reports = await this.db
			.select()
			.from(private_message_reports)
			.where(eq(private_message_reports.status, 'pending'))
			.orderBy(desc(private_message_reports.created_at))
			.limit(limit)
			.offset(offset);

		return await Promise.all(reports.map((r) => this.mapReport(r)));
	}

	/**
	 * Get reports with filtering
	 */
	async getReports(options: {
		status?: ReportStatus;
		limit?: number;
		offset?: number;
	} = {}): Promise<MessageReport[]> {
		const limit = options.limit ?? 20;
		const offset = options.offset ?? 0;

		const reports = await this.db
			.select()
			.from(private_message_reports)
			.where(options.status ? eq(private_message_reports.status, options.status) : undefined)
			.orderBy(desc(private_message_reports.created_at))
			.limit(limit)
			.offset(offset);

		return await Promise.all(reports.map((r: any) => this.mapReport(r)));
	}

	/**
	 * Count pending reports
	 */
	async countPendingReports(): Promise<number> {
		// Simple count implementation
		const pending = await this.getPendingReports({ limit: 1000 });
		return pending.length;
	}

	/**
	 * Update report status
	 */
	async updateReportStatus(
		report_id: number,
		reviewer_id: number,
		status: 'reviewed' | 'dismissed',
		notes?: string
	): Promise<MessageReport> {
		await this.db
			.update(private_message_reports)
			.set({
				status,
				reviewed_by_character_id: reviewer_id,
				reviewed_at: new Date(),
				notes: notes || null
			})
			.where(eq(private_message_reports.id, report_id));

		return (await this.getReportById(report_id))!;
	}

	/**
	 * Get reports for a specific message
	 */
	async getReportsByMessage(message_id: number): Promise<MessageReport[]> {
		const reports = await this.db
			.select()
			.from(private_message_reports)
			.where(eq(private_message_reports.message_id, message_id))
			.orderBy(desc(private_message_reports.created_at));

		return await Promise.all(reports.map((r) => this.mapReport(r)));
	}

	/**
	 * Get reports by reporter
	 */
	async getReportsByReporter(character_id: number): Promise<MessageReport[]> {
		const reports = await this.db
			.select()
			.from(private_message_reports)
			.where(eq(private_message_reports.reported_by_character_id, character_id))
			.orderBy(desc(private_message_reports.created_at));

		return await Promise.all(reports.map((r) => this.mapReport(r)));
	}

	/**
	 * Check if a message has been reported by a character
	 */
	async hasReported(message_id: number, character_id: number): Promise<boolean> {
		const result = await this.db
			.select()
			.from(private_message_reports)
			.where(
				and(
					eq(private_message_reports.message_id, message_id),
					eq(private_message_reports.reported_by_character_id, character_id),
					eq(private_message_reports.status, 'pending')
				)
			)
			.limit(1);

		return result.length > 0;
	}

	/**
	 * Map database report to MessageReport type
	 */
	private async mapReport(report: any): Promise<MessageReport> {
		// Get full message data
		const message_data = await this.db
			.select()
			.from(private_messages)
			.where(eq(private_messages.id, report.message_id))
			.limit(1);

		// Get reporter character
		const reporter = await this.db
			.select()
			.from(characters)
			.where(eq(characters.id, report.reported_by_character_id))
			.limit(1);

		// Get reviewer character if exists
		let reviewer = null;
		if (report.reviewed_by_character_id) {
			const reviewer_data = await this.db
				.select()
				.from(characters)
				.where(eq(characters.id, report.reviewed_by_character_id))
				.limit(1);
			reviewer = reviewer_data.length ? mapToMinimalCharacter(reviewer_data[0]) : null;
		}

		// Get message sender
		let sender = null;
		if (message_data.length && message_data[0].sender_character_id !== null) {
			const sender_data = await this.db
				.select()
				.from(characters)
				.where(eq(characters.id, message_data[0].sender_character_id))
				.limit(1);
			sender = sender_data.length ? mapToMinimalCharacter(sender_data[0]) : { id: 0, name: 'Unknown' };
		} else if (message_data.length) {
			// System message
			sender = { id: 0, name: 'Sistema' };
		}

		return {
			id: report.id,
			message_id: report.message_id,
			message: {
				id: message_data[0]?.id ?? 0,
				conversation_id: message_data[0]?.conversation_id ?? 0,
				sender: sender || { id: 0, name: 'Unknown' },
				message: message_data[0]?.message ?? '',
				reply_to: null,
				created_at: message_data[0]?.created_at ?? new Date()
			},
			reported_by: reporter.length ? mapToMinimalCharacter(reporter[0]) : { id: 0, name: 'Unknown' },
			reason: report.reason,
			status: report.status,
			reviewed_by: reviewer,
			reviewed_at: report.reviewed_at,
			notes: report.notes,
			created_at: report.created_at
		};
	}
}
