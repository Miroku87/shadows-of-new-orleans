// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-01-22
//

import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getChatMessageRepository,
	getLocationRepository
} from '$lib/database/repository_factory';
import type { ChatMessage } from '$lib/types/chat';
import { filterVisibleChatMessages } from '$lib/server/chat/message_utils';
import sharp from 'sharp';
import { THUMBNAIL_EXPORT_SIZE, THUMBNAIL_EXPORT_QUALITY } from '$lib/config/chat_export';
import HTML_TEMPLATE from './template.html?raw';

const IMAGE_FETCH_TIMEOUT_MS = 5000;

const SKILL_ABBREVIATIONS: Record<string, string> = {
	strength: 'FOR',
	dexterity: 'DES',
	constitution: 'COS',
	intelligence: 'INT',
	temperament: 'TEM',
	charisma: 'CAR',
	spark: 'SCI'
};

const ABILITY_LEVEL_LABELS: Record<number, string> = {
	1: 'base',
	2: 'medio',
	3: 'esperto'
};

/**
 * Fetch an image, resize it with sharp, and return a base64 data URI
 */
const fetchImageAsBase64 = async (url: string): Promise<string | null> => {
	try {
		const controller = new AbortController();
		const timeout_id = setTimeout(() => controller.abort(), IMAGE_FETCH_TIMEOUT_MS);

		const response = await fetch(url, { signal: controller.signal });
		clearTimeout(timeout_id);

		if (!response.ok) {
			return null;
		}

		const buffer = Buffer.from(await response.arrayBuffer());

		const resized_buffer = await sharp(buffer)
			.resize(THUMBNAIL_EXPORT_SIZE, THUMBNAIL_EXPORT_SIZE, { fit: 'cover' })
			.jpeg({ quality: THUMBNAIL_EXPORT_QUALITY })
			.toBuffer();

		return `data:image/jpeg;base64,${resized_buffer.toString('base64')}`;
	} catch {
		return null;
	}
};

/**
 * Build a map of profile thumbnail URLs to base64 data URIs
 */
const buildImageMap = async (messages: ChatMessage[]): Promise<Map<string, string>> => {
	const unique_urls = new Set<string>();

	for (const msg of messages) {
		if (msg.character?.profile_thumbnail) {
			unique_urls.add(msg.character.profile_thumbnail);
		}
	}

	const image_map = new Map<string, string>();
	const entries = await Promise.allSettled(
		Array.from(unique_urls).map(async (url) => {
			const data_uri = await fetchImageAsBase64(url);
			return { url, data_uri };
		})
	);

	for (const entry of entries) {
		if (entry.status === 'fulfilled' && entry.value.data_uri) {
			image_map.set(entry.value.url, entry.value.data_uri);
		}
	}

	return image_map;
};

/** Escapes HTML special characters */
const escapeHtml = (text: string): string => {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#039;');
};

/** Escape special regex characters in a string */
const escapeRegex = (str: string): string => {
	return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

/** Build a regex pattern for matching content between delimiters */
const buildPattern = (start_delimiter: string, end_delimiter: string): RegExp => {
	const escaped_start = escapeRegex(start_delimiter);
	const escaped_end = escapeRegex(end_delimiter);
	const negated_end = escapeRegex(end_delimiter);
	return new RegExp(`${escaped_start}([^${negated_end}]+)${escaped_end}`, 'g');
};

// Delimiter patterns matching parsed_message.svelte
const SPECIAL_PATTERNS = [
	{ type: 'dialogue', regex: buildPattern('<', '>') },
	{ type: 'ability', regex: buildPattern('[', ']') },
	{ type: 'item', regex: buildPattern('{', '}') },
	{ type: 'mention', regex: buildPattern('@', '@') },
	{ type: 'free-tag', regex: buildPattern('\u00AB', '\u00BB') }
];

/**
 * Parse message text with special string formatting, replicating parsed_message.svelte logic
 */
const parseMessageHtml = (text: string): string => {
	const matches: Array<{
		type: string;
		content: string;
		raw: string;
		start: number;
		end: number;
	}> = [];

	for (const pattern of SPECIAL_PATTERNS) {
		const regex = new RegExp(pattern.regex.source, 'g');
		let match;
		while ((match = regex.exec(text)) !== null) {
			matches.push({
				type: pattern.type,
				content: match[1],
				raw: match[0],
				start: match.index,
				end: match.index + match[0].length
			});
		}
	}

	matches.sort((a, b) => a.start - b.start);

	if (matches.length === 0) {
		return escapeHtml(text);
	}

	let result = '';
	let current_index = 0;

	for (const match of matches) {
		// Plain text before this match
		if (current_index < match.start) {
			result += escapeHtml(text.slice(current_index, match.start));
		}

		const escaped_content = escapeHtml(match.content);

		switch (match.type) {
			case 'dialogue':
				result += `<span class="dialogue">\u00AB${escaped_content}\u00BB</span>`;
				break;
			case 'ability':
				result += `<span class="ability">${escaped_content}</span>`;
				break;
			case 'item':
				result += `<span class="item">${escaped_content}</span>`;
				break;
			case 'mention':
				result += `<span class="mention">${escaped_content}</span>`;
				break;
			case 'free-tag':
				result += `<span class="free-tag">${escaped_content}</span>`;
				break;
			default:
				result += escapeHtml(match.raw);
		}

		current_index = match.end;
	}

	// Remaining plain text
	if (current_index < text.length) {
		result += escapeHtml(text.slice(current_index));
	}

	return result;
};

/** Formats a stat name to its abbreviation */
const formatStatName = (stat_name: string | null): string => {
	if (!stat_name) return '';
	return stat_name
		.split('/')
		.map((s) => SKILL_ABBREVIATIONS[s] || s.toUpperCase())
		.join('/');
};

/** Formats a modifier number with sign */
const formatModifier = (modifier: number): string => {
	return modifier >= 0 ? `+ ${modifier}` : `${modifier}`;
};

/**
 * Generate HTML content for chat export - replicates the dark theme of the site
 */
const generateChatHTML = (
	location_name: string,
	messages: ChatMessage[],
	start_time: Date,
	end_time: Date,
	image_map: Map<string, string>,
	is_master: boolean
): string => {
	const formatDate = (date: Date): string => {
		return date.toLocaleString('it-IT', {
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit'
		});
	};

	const formatTime = (date: Date): string => {
		return date.toLocaleTimeString('it-IT', {
			hour: '2-digit',
			minute: '2-digit'
		});
	};

	// Build a map from thumbnail URL to a unique CSS class name
	const avatar_class_map = new Map<string, string>();
	let avatar_counter = 0;
	for (const [url] of image_map) {
		avatar_class_map.set(url, `av-${avatar_counter++}`);
	}

	// Generate avatar CSS rules (each base64 appears only once)
	const avatar_css = Array.from(image_map.entries())
		.map(([url, data_uri]) => {
			const cls = avatar_class_map.get(url)!;
			return `.${cls}{background-image:url(${data_uri});background-size:cover;}`;
		})
		.join('\n    ');

	/** Renders the character avatar */
	const renderAvatar = (msg: ChatMessage): string => {
		const character_name = msg.character?.name || 'Sconosciuto';
		const thumbnail_url = msg.character?.profile_thumbnail;
		const avatar_cls = thumbnail_url ? avatar_class_map.get(thumbnail_url) : undefined;

		if (avatar_cls) {
			return `<div class="character-avatar ${avatar_cls}" role="img" aria-label="${escapeHtml(character_name)}"></div>`;
		}

		const initial = character_name.charAt(0).toUpperCase();
		return `<div class="character-avatar-placeholder">${initial}</div>`;
	};

	/** Gets the CSS class for a message type */
	const getMessageTypeClass = (message_type: string): string => {
		return message_type.replace(/_/g, '-');
	};

	/** Renders dice roll display matching the site's format */
	const renderDiceRoll = (roll: {
		ability_id: number | null;
		ability?: { id: number; name: string; type: string; use_type: string; level: number };
		dice_sides: number;
		dice_roll_result: number;
		ability_skill_modifier: number;
		ability_skill_name: string | null;
		ability_level_modifier: number | null;
		extra_modifier: number;
		total: number;
		status: string;
		visible_for_players: boolean;
	}): string => {
		if (!roll.visible_for_players && !is_master) return '';

		const is_critical_success =
			(roll.dice_sides === 10 && roll.dice_roll_result === 10) ||
			(roll.dice_sides === 20 && roll.dice_roll_result === 20);
		const is_critical_failure =
			(roll.dice_sides === 10 && roll.dice_roll_result === 1) ||
			(roll.dice_sides === 20 && roll.dice_roll_result === 1);
		const is_canceled = roll.status === 'canceled';

		let roll_class = 'dice-roll';
		if (is_canceled) roll_class += ' canceled';
		else if (is_critical_success) roll_class += ' critical-success';
		else if (is_critical_failure) roll_class += ' critical-failure';

		// Private badge (visible only to masters for hidden rolls)
		const private_badge = !roll.visible_for_players
			? '<span class="badge bg-danger me-1">Privato</span>'
			: '';

		// Ability badge
		let ability_badge = '';
		if (roll.ability) {
			ability_badge = `<span class="badge bg-primary me-1">${escapeHtml(roll.ability.name)}</span>`;
		} else if (roll.ability_skill_name === 'percezione') {
			ability_badge = `<span class="badge bg-primary me-1">Percezione</span>`;
		}

		// Dice formula
		let formula = `d${roll.dice_sides}(${roll.dice_roll_result})`;

		if (roll.ability_skill_modifier !== 0 && roll.ability_skill_name) {
			if (roll.ability_skill_name === 'percezione') {
				formula += ` + INT(${roll.ability_skill_modifier})`;
			} else {
				formula += ` + ${formatStatName(roll.ability_skill_name)}(${roll.ability_skill_modifier})`;
			}
		}

		if (roll.ability_level_modifier) {
			const level_label = roll.ability?.level ? (ABILITY_LEVEL_LABELS[roll.ability.level] || '') : '';
			formula += ` + ${level_label}(${roll.ability_level_modifier})`;
		}

		if (roll.extra_modifier !== 0) {
			formula += ` ${formatModifier(roll.extra_modifier)}`;
		}

		formula += ` = <span class="dice-result-value">${roll.total}</span>`;

		// Critical badges
		let critical_badge = '';
		if (is_critical_success) {
			critical_badge = '<span class="badge bg-success ms-2">Successo Critico!</span>';
		} else if (is_critical_failure) {
			critical_badge = '<span class="badge bg-danger ms-2">Fallimento Critico!</span>';
		}

		return `
		<div class="${roll_class}">
			<div class="dice-roll-content">
				${private_badge}${ability_badge}
				<span class="dice-formula">${formula}</span>
				${critical_badge}
			</div>
		</div>`;
	};

	// Generate messages HTML
	const messages_html = messages
		.filter((msg) => {
			// Masters see everything
			if (is_master) return true;
			// Hide dice_roll_only messages where all rolls are hidden from players
			const is_dice_only = msg.message_type === 'dice_roll_only' || msg.message_type === 'dice_roll_only_whisper';
			if (!is_dice_only) return true;
			if (!msg.dice_rolls || msg.dice_rolls.length === 0) return true;
			const all_hidden = msg.dice_rolls.every((roll) => !roll.visible_for_players);
			return !all_hidden;
		})
		.map((msg) => {
			const character_name = msg.character?.name || 'Sconosciuto';
			const timestamp = formatTime(msg.created_at);
			const type_class = getMessageTypeClass(msg.message_type);
			const avatar_html = msg.message_type !== 'master_note' ? renderAvatar(msg) : '';

			// Character tag
			const char_tag_html = msg.character_tag
				? `<span class="text-muted fst-italic ms-2">[${escapeHtml(msg.character_tag)}]</span>`
				: '';

			// Message tag
			const msg_tag_html = msg.message_tag
				? `<div class="message-tag text-muted small mb-1">[${escapeHtml(msg.message_tag)}]</div>`
				: '';

			// Whisper recipients
			let whisper_html = '';
			if (
				(msg.message_type === 'whisper' || msg.message_type === 'dice_roll_only_whisper') &&
				msg.whisper_recipients &&
				msg.whisper_recipients.length > 0
			) {
				const recipient_names = msg.whisper_recipients
					.map((r) => r.recipient?.name || (r.is_master_group ? 'Master' : 'Sconosciuto'))
					.join(', ');
				whisper_html = `<span class="text-muted small">sussurra a</span> <span class="text-muted small fw-medium">${escapeHtml(recipient_names)}</span>`;
			}

			// Message text
			const message_text = msg.message
				? `<div class="message-content mb-2" style="white-space:pre-wrap;word-break:break-word;line-height:1.5">${parseMessageHtml(msg.message)}</div>`
				: '';

			// Dice rolls
			let dice_html = '';
			if (msg.dice_rolls && msg.dice_rolls.length > 0) {
				const rolls_html = msg.dice_rolls
					.map((roll) => renderDiceRoll(roll as Parameters<typeof renderDiceRoll>[0]))
					.filter((html) => html !== '')
					.join('\n');

				if (rolls_html) {
					dice_html = `<div class="dice-rolls-container">${rolls_html}</div>`;
				}
			}

			// Build message based on type
			if (msg.message_type === 'master_note') {
				return `
		<div class="chat-message ${type_class}">
			${msg_tag_html}
			${message_text}
			${dice_html}
		</div>`;
			}

			if (msg.message_type === 'offgame_note') {
				return `
		<div class="chat-message ${type_class}">
			<div class="d-flex justify-content-between align-items-start gap-3 mb-1">
				<div class="offgame-text-content">
					<span class="fw-bold">${escapeHtml(character_name)}:</span>
					${msg.message ? `<span class="ms-1">${parseMessageHtml(msg.message)}</span>` : ''}
				</div>
				<span class="message-timestamp text-muted small flex-shrink-0">${timestamp}</span>
			</div>
			${msg_tag_html}
			${dice_html}
		</div>`;
			}

			// Standard and whisper messages share the same avatar + content layout
			return `
		<div class="chat-message ${type_class}">
			<div class="d-flex gap-3">
				<div class="flex-shrink-0">
					${avatar_html}
				</div>
				<div class="flex-grow-1">
					<div class="d-flex justify-content-between align-items-start mb-1">
						<div class="d-flex gap-2 align-items-center flex-wrap">
							<span class="fw-bold">${escapeHtml(character_name)}</span>
							${whisper_html}
							${char_tag_html}
						</div>
						<span class="message-timestamp text-muted small">${timestamp}</span>
					</div>
					${msg_tag_html}
					${message_text}
					${dice_html}
				</div>
			</div>
		</div>`;
		})
		.join('\n');

	return HTML_TEMPLATE
		.replace('{{LOCATION_NAME}}', escapeHtml(location_name))
		.replace('{{LOCATION_NAME}}', escapeHtml(location_name))
		.replace('{{AVATAR_CSS}}', avatar_css)
		.replace('{{DATE_START}}', formatDate(start_time))
		.replace('{{DATE_END}}', formatDate(end_time))
		.replace('{{MESSAGES}}', messages_html);
};

/**
 * GET /api/chat/[location_id]/export/html
 * Export chat messages as standalone HTML file
 */
export const GET: RequestHandler = async ({ params, url, locals }) => {
	if (!locals.user || !locals.session) {
		error(401, 'Non autenticato');
	}

	const location_id = parseInt(params.location_id);
	if (isNaN(location_id)) {
		error(400, 'Location ID non valido');
	}

	// Get query parameters
	const start_time_str = url.searchParams.get('start_time');
	const end_time_str = url.searchParams.get('end_time');
	const is_inline = url.searchParams.get('inline') === 'true';

	if (!start_time_str) {
		error(400, 'Parametro start_time mancante');
	}

	const start_time = new Date(start_time_str);
	if (isNaN(start_time.getTime())) {
		error(400, 'start_time non valido');
	}

	const end_time = end_time_str ? new Date(end_time_str) : new Date();
	if (end_time_str && isNaN(end_time.getTime())) {
		error(400, 'end_time non valido');
	}

	try {
		const location_repository = getLocationRepository();
		const chat_message_repository = getChatMessageRepository();

		// Get location info
		const location = await location_repository.findById(location_id);
		if (!location) {
			error(404, 'Location non trovata');
		}

		// Get messages for export
		const messages_raw = await chat_message_repository.findForExport(
			location_id,
			start_time,
			end_time
		);

		// Type assertion: repository returns compatible structure with ChatMessage
		const all_messages = messages_raw as unknown as ChatMessage[];

		const character_id = locals.user!.id;
		const is_master = locals.user!.is_master;

		// Filter messages based on user permissions (same logic as GET /messages)
		const messages = filterVisibleChatMessages(all_messages, character_id, is_master);

		// Build image map with base64-encoded resized thumbnails
		const image_map = await buildImageMap(messages);

		// Generate HTML
		const html = generateChatHTML(
			location.name,
			messages,
			start_time,
			end_time,
			image_map,
			is_master
		);

		// Create filename
		const date_stamp = new Date().toISOString().split('T')[0];
		const safe_location_name = location.name.replace(/[^a-zA-Z0-9]/g, '_');
		const filename = `chat_${safe_location_name}_${date_stamp}.html`;

		// Build response headers
		const headers: Record<string, string> = {
			'Content-Type': 'text/html; charset=utf-8'
		};

		if (!is_inline) {
			headers['Content-Disposition'] = `attachment; filename="${filename}"`;
		}

		return new Response(html, { headers });
	} catch (err) {
		console.error('Error exporting chat to HTML:', err);
		error(500, 'Errore durante l\'export della chat');
	}
};
