// Project: shadows-of-new-orleans
//
// Author(s): Andrea Silvestri
//
// Date: 2026-01-31
//

import {
	SMTP_HOST,
	SMTP_PORT,
	SMTP_SECURE,
	SMTP_USER,
	SMTP_PASS,
	SMTP_FROM,
	SMTP_FROM_NAME,
	BASE_URL
} from '$env/static/private';
import nodemailer, { type Transporter } from 'nodemailer';
import {
	getPasswordResetEmailTemplate,
	getPasswordResetEmailPlainText,
	getVerificationEmailTemplate,
	getVerificationEmailPlainText
} from './email_templates';

/**
 * SMTP configuration from environment variables
 */
interface SMTPConfig {
	host: string;
	port: number;
	secure: boolean;
	user: string;
	pass: string;
	from: string;
	from_name: string;
}

/**
 * Singleton email sender using nodemailer
 */
class EmailSender {
	private transporter: Transporter | null = null;
	private config: SMTPConfig | null = null;
	private initialized: boolean = false;

	/**
	 * Initializes the email transporter with SMTP configuration from environment variables
	 */
	initialize(): void {
		if (this.initialized) {
			return;
		}

		if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !SMTP_FROM) {
			console.error('[EmailSender] SMTP configuration is incomplete. Email sending will be disabled.');
			console.error('[EmailSender] Required env vars: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM');
			console.error('[EmailSender] Current values:', {
				SMTP_HOST: SMTP_HOST || 'MISSING',
				SMTP_PORT: SMTP_PORT || 'MISSING',
				SMTP_USER: SMTP_USER || 'MISSING',
				SMTP_PASS: SMTP_PASS ? '***SET***' : 'MISSING',
				SMTP_FROM: SMTP_FROM || 'MISSING'
			});
			this.initialized = false;
			return;
		}

		this.config = {
			host: SMTP_HOST,
			port: parseInt(SMTP_PORT, 10),
			secure: SMTP_SECURE === 'true',
			user: SMTP_USER,
			pass: SMTP_PASS,
			from: SMTP_FROM,
			from_name: SMTP_FROM_NAME || 'Shadows of New Orleans'
		};

		this.transporter = nodemailer.createTransport({
			host: this.config.host,
			port: this.config.port,
			secure: this.config.secure,
			auth: {
				user: this.config.user,
				pass: this.config.pass
			}
		});

		this.initialized = true;
		console.log('[EmailSender] SMTP transporter initialized successfully');
		console.log(`[EmailSender] Host: ${this.config.host}:${this.config.port}, Secure: ${this.config.secure}`);
	}

	/**
	 * Sends a password reset email with the new password
	 * @param recipient_email - The email address to send to
	 * @param new_password - The newly generated password
	 * @param login_url - Optional login URL (defaults to relative path)
	 */
	async sendPasswordResetEmail(
		recipient_email: string,
		new_password: string,
		login_url?: string
	): Promise<void> {
		if (!this.initialized || !this.transporter || !this.config) {
			console.error('[EmailSender] Cannot send email: transporter not initialized');
			throw new Error('Email sender not initialized. Check SMTP configuration.');
		}

		try {
			const html_content = getPasswordResetEmailTemplate(new_password, login_url);
			const text_content = getPasswordResetEmailPlainText(new_password, login_url);

			const mail_options = {
				from: `"${this.config.from_name}" <${this.config.from}>`,
				to: recipient_email,
				subject: 'Reset Password - Shadows of New Orleans',
				text: text_content,
				html: html_content
			};

			const info = await this.transporter.sendMail(mail_options);

			console.log('[EmailSender] Password reset email sent successfully');
			console.log(`[EmailSender] Message ID: ${info.messageId}`);
			console.log(`[EmailSender] Recipient: ${recipient_email}`);
		} catch (error) {
			console.error('[EmailSender] Failed to send password reset email:', error);
			throw new Error('Failed to send password reset email');
		}
	}

	/**
	 * Sends a verification email with a token link
	 * @param recipient_email - The email address to send to
	 * @param character_name - The character's name
	 * @param token - The verification token
	 * @returns Promise<boolean> - true on success, false on failure
	 */
	async sendVerificationEmail(
		recipient_email: string,
		character_name: string,
		token: string
	): Promise<boolean> {
		if (!this.initialized || !this.transporter || !this.config) {
			console.error('[EmailSender] Cannot send verification email: transporter not initialized');
			return false;
		}

		try {
			const verification_link = `${BASE_URL}/auth/verify-email?token=${token}`;

			const html_content = getVerificationEmailTemplate(verification_link, character_name);
			const text_content = getVerificationEmailPlainText(verification_link, character_name);

			const mail_options = {
				from: `"${this.config.from_name}" <${this.config.from}>`,
				to: recipient_email,
				subject: 'Verifica Email - Shadows of New Orleans',
				text: text_content,
				html: html_content
			};

			const info = await this.transporter.sendMail(mail_options);

			console.log('[EmailSender] Verification email sent successfully');
			console.log(`[EmailSender] Message ID: ${info.messageId}`);
			console.log(`[EmailSender] Recipient: ${recipient_email}`);
			return true;
		} catch (error) {
			console.error('[EmailSender] Failed to send verification email:', error);
			return false;
		}
	}

	/**
	 * Checks if the email sender is properly configured and initialized
	 */
	isInitialized(): boolean {
		return this.initialized;
	}

	/**
	 * Verifies the SMTP connection (useful for testing)
	 */
	async verifyConnection(): Promise<boolean> {
		if (!this.transporter) {
			return false;
		}

		try {
			await this.transporter.verify();
			console.log('[EmailSender] SMTP connection verified successfully');
			return true;
		} catch (error) {
			console.error('[EmailSender] SMTP connection verification failed:', error);
			return false;
		}
	}
}

// Export singleton instance
export const email_sender = new EmailSender();
