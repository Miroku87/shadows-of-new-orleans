// Project: shadows-of-new-orleans
//
// Author(s): Andrea Silvestri
//
// Date: 2026-01-31
//

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getCharacterRepository } from '$lib/database/repository_factory';
import { email_sender } from '$lib/server/email/email_sender';
import type { ForgotPasswordRequest, ForgotPasswordResponse } from '$lib/types/auth';

/**
 * POST /api/auth/forgot-password
 * Handle forgot password requests
 * - Validates email format
 * - Checks rate limiting (max 3 requests per 15 minutes)
 * - Generates new random password
 * - Sends email with new password
 * - Always returns generic success message (doesn't reveal if email exists)
 */
export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	try {
		const body = (await request.json()) as ForgotPasswordRequest;
		const { email } = body;

		if (!email || typeof email !== 'string') {
			return json(
				{
					success: false,
					message: "L'indirizzo email è richiesto."
				} satisfies ForgotPasswordResponse,
				{ status: 400 }
			);
		}

		const email_regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
		if (!email_regex.test(email)) {
			return json(
				{
					success: false,
					message: "L'indirizzo email non è valido."
				} satisfies ForgotPasswordResponse,
				{ status: 400 }
			);
		}

		const character_repository = getCharacterRepository();

		const is_under_limit = await character_repository.checkPasswordResetRateLimit(email);

		if (!is_under_limit) {
			return json(
				{
					success: false,
					message: 'Troppe richieste. Riprova tra qualche minuto.'
				} satisfies ForgotPasswordResponse,
				{ status: 429 }
			);
		}

		const client_ip = getClientAddress();
		await character_repository.logPasswordResetRequest(email, client_ip);

		const new_password = await character_repository.resetPasswordWithRandom(email);

		if (new_password) {
			try {
				email_sender.initialize();

				if (email_sender.isInitialized()) {
					await email_sender.sendPasswordResetEmail(email, new_password);
					console.log(`[ForgotPassword] Password reset email sent to ${email}`);
				} else {
					console.error('[ForgotPassword] Email sender not initialized. Skipping email send.');
					console.log(
						`[ForgotPassword] Would have sent password reset email to ${email} with password: ${new_password}`
					);
				}
			} catch (email_error) {
				console.error('[ForgotPassword] Failed to send email:', email_error);
			}
		} else {
			console.log(`[ForgotPassword] Email ${email} not found in database. No email sent.`);
		}

		return json(
			{
				success: true,
				message:
					"Se l'indirizzo email esiste nel sistema, riceverai una nuova password a breve."
			} satisfies ForgotPasswordResponse,
			{ status: 200 }
		);
	} catch (error) {
		console.error('[ForgotPassword] Unexpected error:', error);

		return json(
			{
				success: false,
				message: 'Si è verificato un errore. Riprova più tardi.'
			} satisfies ForgotPasswordResponse,
			{ status: 500 }
		);
	}
};
