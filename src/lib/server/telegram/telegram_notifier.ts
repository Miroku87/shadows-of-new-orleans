// Project: shadows-of-new-orleans
//
// Author(s): Andrea Silvestri
//
// Date: 2026-03-16
//

import {
	TELEGRAM_BOT_TOKEN,
	TELEGRAM_NOTIFICATIONS_CHAT_ID,
	BASE_URL,
	ENVIRONMENT
} from '$env/static/private';
import {
	REDIRECT_PARAM,
	REDIRECT_CHARACTER_ID_PARAM,
	REDIRECT_TARGET_CHARACTER_SHEET
} from '$config/routes';
import { ENVIRONMENT_PRODUCTION } from '$config/environment';
const TELEGRAM_API_BASE = 'https://api.telegram.org';

/**
 * Singleton Telegram notifier for sending bot messages via the Telegram Bot API
 */
class TelegramNotifier {
	private initialized: boolean = false;
	private bot_token: string = '';
	private chat_id: string = '';
	private base_url: string = '';

	/**
	 * Initializes the notifier with environment variables. Skips if already initialized or misconfigured.
	 */
	initialize(): void {
		if (this.initialized) {
			return;
		}

		if (!TELEGRAM_BOT_TOKEN || TELEGRAM_BOT_TOKEN.includes('[') ||
			!TELEGRAM_NOTIFICATIONS_CHAT_ID || TELEGRAM_NOTIFICATIONS_CHAT_ID.includes('[')) {
			console.warn('[TelegramNotifier] Telegram configuration is incomplete or uses placeholder values. Notifications will be disabled.');
			return;
		}

		this.bot_token = TELEGRAM_BOT_TOKEN;
		this.chat_id = TELEGRAM_NOTIFICATIONS_CHAT_ID;
		this.base_url = BASE_URL || '';
		this.initialized = true;

		console.log('[TelegramNotifier] Initialized successfully');
	}

	/**
	 * Checks if the notifier is properly configured and initialized
	 */
	isInitialized(): boolean {
		return this.initialized;
	}

	/**
	 * Sends a notification when a character requests approval
	 */
	async notifyCharacterPendingApproval(character_id: number, character_name: string): Promise<void> {
		if (!this.initialized) {
			return;
		}

		const character_url = `${this.base_url}/?${REDIRECT_PARAM}=${REDIRECT_TARGET_CHARACTER_SHEET}&${REDIRECT_CHARACTER_ID_PARAM}=${character_id}`;
		const escaped_name = this.escapeHtml(character_name);
		const is_production = ENVIRONMENT === ENVIRONMENT_PRODUCTION;

		let text: string;
		if (!is_production) {
			text = `\u26A0\uFE0F <b>[${ENVIRONMENT.toUpperCase()}] Richiesta di approvazione</b> \u26A0\uFE0F\n\nIl personaggio <b>${escaped_name}</b> ha richiesto l'approvazione.\n\n<a href="${character_url}">Vai alla scheda</a>`;
		} else {
			text = `<b>Richiesta di approvazione</b>\n\nIl personaggio <b>${escaped_name}</b> ha richiesto l'approvazione.\n\n<a href="${character_url}">Vai alla scheda</a>`;
		}

		await this.sendMessage(text);
	}

	/**
	 * Sends a message to the configured Telegram chat
	 */
	private async sendMessage(text: string): Promise<void> {
		const url = `${TELEGRAM_API_BASE}/bot${this.bot_token}/sendMessage`;

		try {
			const response = await fetch(url, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					chat_id: this.chat_id,
					text,
					parse_mode: 'HTML',
					disable_web_page_preview: true
				})
			});

			if (!response.ok) {
				const body = await response.text();
				console.error(`[TelegramNotifier] Telegram API error (${response.status}):`, body);
				return;
			}

			console.log('[TelegramNotifier] Message sent successfully');
		} catch (err) {
			console.error('[TelegramNotifier] Failed to send message:', err);
		}
	}

	/**
	 * Escapes HTML special characters for Telegram HTML parse mode
	 */
	private escapeHtml(text: string): string {
		return text
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;');
	}
}

// Export singleton instance
export const telegram_notifier = new TelegramNotifier();
