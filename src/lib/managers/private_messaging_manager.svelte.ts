/**
 * Private Messaging Manager - centralized state management for private messaging
 * Handles conversations, messages, and SSE connection
 */

import type { ConversationListItem, ConversationDetails, PrivateMessage, PrivateMessageType } from '$lib/types/private_messages';
import { DEFAULT_VIEW, DEFAULT_MESSAGE_TYPE_FROM_EXTERNAL } from '$lib/config/private_messaging';
import { notificationManager } from '$lib/managers/notification_manager.svelte';
import { conversationDetailsToListItem } from '$lib/database/mappers/private_message_mapper';
import { characterManager } from '$lib/managers/character_manager.svelte';
import { toastsManager } from '$lib/managers/toasts_manager.svelte';
import { htmlToPlainText } from '$lib/utils/html';

/**
 * Convert date strings from API to Date objects recursively
 */
const parseDates = (obj: any): any => {
	if (!obj) return obj;
	if (Array.isArray(obj)) {
		return obj.map(parseDates);
	}
	if (typeof obj === 'object') {
		const result: any = {};
		for (const key in obj) {
			const value = obj[key];
			if (key.endsWith('_at') && typeof value === 'string') {
				result[key] = new Date(value);
			} else if (typeof value === 'object') {
				result[key] = parseDates(value);
			} else {
				result[key] = value;
			}
		}
		return result;
	}
	return obj;
};

interface PrivateMessagingState {
	current_view: 'list' | 'conversation' | 'compose';
	current_type: PrivateMessageType;
	conversations: ConversationListItem[];
	current_conversation: ConversationDetails | null;
	messages: PrivateMessage[];
	is_loading: boolean;
	is_initial_load: boolean;
	error_message: string | null;
	search_query: string;
	has_more_messages: boolean;
	unread_counts: {
		in_game: number;
		off_game: number;
		total: number;
	};
	compose_recipient_ids: number[];
	compose_type: PrivateMessageType;
	sse_connection: EventSource | null;
	sse_connected: boolean;
}

/**
 * Private Messaging Manager - Singleton for managing private messaging state and operations
 */
class PrivateMessagingManager {
	private state = $state<PrivateMessagingState>({
		current_view: 'list',
		current_type: DEFAULT_VIEW,
		conversations: [],
		current_conversation: null,
		messages: [],
		is_loading: false,
		is_initial_load: true,
		error_message: null,
		search_query: '',
		has_more_messages: false,
		unread_counts: {
			in_game: 0,
			off_game: 0,
			total: 0
		},
		compose_recipient_ids: [],
		compose_type: DEFAULT_MESSAGE_TYPE_FROM_EXTERNAL,
		sse_connection: null,
		sse_connected: false
	});

	// Getters
	get current_view() {
		return this.state.current_view;
	}

	get current_type() {
		return this.state.current_type;
	}

	get conversations() {
		return this.state.conversations;
	}

	get current_conversation() {
		return this.state.current_conversation;
	}

	get messages() {
		return this.state.messages;
	}

	get is_loading() {
		return this.state.is_loading;
	}

	get is_initial_load() {
		return this.state.is_initial_load;
	}

	get error_message() {
		return this.state.error_message;
	}

	get search_query() {
		return this.state.search_query;
	}

	get has_more_messages() {
		return this.state.has_more_messages;
	}

	get unread_counts() {
		return this.state.unread_counts;
	}

	get compose_recipient_ids() {
		return this.state.compose_recipient_ids;
	}

	get compose_type() {
		return this.state.compose_type;
	}

	get sse_connection() {
		return this.state.sse_connection;
	}

	get sse_connected() {
		return this.state.sse_connected;
	}

	// View navigation
	showList = () => {
		// Remove virtual conversations (negative ID) from list when navigating away
		this.state.conversations = this.state.conversations.filter(c => c.id > 0);
		this.state.current_view = 'list';
		this.state.current_conversation = null;
		this.state.messages = [];
		this.clearError();
	};

	showConversation = (conversation_id: number) => {
		const conversation = this.state.conversations.find((c: ConversationListItem) => c.id === conversation_id);
		if (conversation) {
			// Convert ConversationListItem to ConversationDetails with minimal data for immediate UI update
			this.state.current_conversation = {
				id: conversation.id,
				group_name: conversation.group_name,
				type: conversation.type,
				participants: conversation.participants,
				messages: [],
				unread_count: conversation.unread_count,
				created_by: conversation.participants[0] || { id: 0, name: '' },
				created_at: conversation.created_at,
				updated_at: conversation.updated_at
			};
			this.state.current_view = 'conversation';
			this.state.current_type = conversation.type;

			// Skip API fetch for virtual conversations (negative ID = not yet persisted)
			if (conversation_id > 0) {
				this.loadConversation(conversation_id);
			}
		}
	};


	// Conversations
	loadConversations = async () => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const url = new URL('/api/private-messages/conversations', window.location.origin);
			url.searchParams.set('type', this.state.current_type);
			url.searchParams.set('limit', '20');
			url.searchParams.set('offset', '0');

			const response = await fetch(url.toString());

			if (!response.ok) {
				throw new Error(`HTTP ${response.status}`);
			}

			const data = await response.json();
			// Convert date strings to Date objects
			this.state.conversations = parseDates(data.data.conversations || []);
		} catch (err) {
			this.state.error_message = `Error loading conversations: ${(err as Error).message}`;
			console.error('Error loading conversations:', err);
		} finally {
			this.state.is_loading = false;
			this.state.is_initial_load = false;
		}
	};

	loadConversation = async (conversation_id: number) => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const response = await fetch(`/api/private-messages/conversations/${conversation_id}`);

			if (!response.ok) {
				throw new Error(`HTTP ${response.status}`);
			}

			const data = await response.json();
			// The endpoint returns the conversation directly in data.data
			const conversation = parseDates(data.data);
			this.state.current_conversation = conversation || null;
			this.state.messages = conversation?.messages || [];
			this.state.has_more_messages = data.data.has_more || false;

			// Mark as read automatically when opened
			await this.markAsRead(conversation_id);
		} catch (err) {
			this.state.error_message = `Error loading conversation: ${(err as Error).message}`;
			console.error('Error loading conversation:', err);
		} finally {
			this.state.is_loading = false;
		}
	};

	// Messages
	sendMessage = async (message: string, reply_to_message_id?: number) => {
		if (!this.state.current_conversation) {
			this.state.error_message = 'No conversation selected';
			return;
		}

		this.state.is_loading = true;
		this.clearError();

		try {
			let conversation_id = this.state.current_conversation.id;

			// If conversation is virtual (negative ID), create it now
			if (conversation_id < 0) {
				const virtual_id = conversation_id;
				const current_character = characterManager.getCharacter();
				if (!current_character) {
					throw new Error('No character selected');
				}

				// Get other participant ID
				const other_participant_id = this.state.current_conversation.participants[0]?.id;
				if (!other_participant_id) {
					throw new Error('No participant found');
				}

				// Create or find conversation using repository method
				const create_response = await fetch('/api/private-messages/conversations/find-or-create', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						other_character_id: other_participant_id,
						type: this.state.current_conversation.type
					})
				});

				if (!create_response.ok) {
					throw new Error(`Failed to create conversation: ${create_response.status}`);
				}

				const created_data = await create_response.json();
				conversation_id = created_data.conversation_id;

				// Update current conversation with real ID
				this.state.current_conversation.id = conversation_id;

				// Replace virtual conversation in list with real ID
				const virtual_idx = this.state.conversations.findIndex(c => c.id === virtual_id);
				if (virtual_idx >= 0) {
					this.state.conversations[virtual_idx].id = conversation_id;
				}
			}

			const response = await fetch(
				`/api/private-messages/conversations/${conversation_id}/messages`,
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						message,
						reply_to_message_id
					})
				}
			);

			if (!response.ok) {
				const error_data = await response.json();
				throw new Error(error_data.message || `HTTP ${response.status}`);
			}

			await response.json();

			// Create optimistic message with negative ID for immediate display
			const optimistic_id = Date.now() * -1;
			const optimistic_message: PrivateMessage = {
				id: optimistic_id,
				conversation_id: this.state.current_conversation.id,
				sender: {
					id: characterManager.getCharacter()?.id || 0,
					name: characterManager.getCharacter()?.name || 'Unknown'
				},
				message: message, // Use the message parameter, not server response
				reply_to: reply_to_message_id ? null : null, // Will be updated by SSE with full reply_to data
				created_at: new Date()
			};

			// Add optimistic message immediately - use reassignment for reactivity
			this.state.messages = [...this.state.messages, optimistic_message];

			// Update conversation in list (SSE doesn't notify the sender)
			const conversation_idx = this.state.conversations.findIndex(
				c => c.id === this.state.current_conversation!.id
			);
			if (conversation_idx >= 0) {
				this.state.conversations[conversation_idx].last_message_text = htmlToPlainText(message);
				this.state.conversations[conversation_idx].last_message_sender =
					characterManager.getCharacter()?.name || '';
				this.state.conversations[conversation_idx].last_message_at = new Date();
				this.state.conversations[conversation_idx].updated_at = new Date();
			}

			// Update conversation updated_at
			if (this.state.current_conversation) {
				this.state.current_conversation.updated_at = new Date();
			}

			// Auto-scroll to bottom happens in component
		} catch (err) {
			this.state.error_message = `Error sending message: ${(err as Error).message}`;
			console.error('Error sending message:', err);
		} finally {
			this.state.is_loading = false;
		}
	};

	createConversation = async (data: {
		recipient_ids: number[];
		group_name?: string;
		message?: string;
		type: PrivateMessageType;
	}): Promise<ConversationDetails> => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const response = await fetch('/api/private-messages/conversations', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					recipient_ids: data.recipient_ids,
					group_name: data.group_name,
					message: data.message,
					type: data.type
				})
			});

			if (!response.ok) {
				const error_data = await response.json();
				throw new Error(error_data.message || `HTTP ${response.status}`);
			}

			const result = await response.json();
			const conversation = parseDates(result.data);

			if (!conversation) {
				throw new Error('API returned null conversation');
			}

			// Convert ConversationDetails to ConversationListItem
			const current_character_id = characterManager.getCharacter()?.id;
			if (current_character_id) {
				const list_item = conversationDetailsToListItem(conversation, current_character_id);
				this.state.conversations.unshift(list_item);
			}

			return conversation;
		} catch (err) {
			this.state.error_message = `Error creating conversation: ${(err as Error).message}`;
			console.error('Error creating conversation:', err);
			throw err;
		} finally {
			this.state.is_loading = false;
		}
	};

	findOrCreateOneToOneConversation = async (data: {
		type: PrivateMessageType;
		other_character_id: number;
		other_character_name?: string;
	}): Promise<ConversationDetails> => {
		this.state.is_loading = true;
		this.clearError();

		try {
			// Search for existing conversation only (no DB creation)
			const url = new URL('/api/private-messages/conversations/find', window.location.origin);
			url.searchParams.set('other_character_id', String(data.other_character_id));
			url.searchParams.set('type', data.type);

			const response = await fetch(url.toString());

			if (!response.ok) {
				throw new Error(`HTTP ${response.status}`);
			}

			const existing_conversation = await response.json();

			// If conversation exists, return it
			if (existing_conversation) {
				const conversation = parseDates(existing_conversation);

				// Add to conversations list if not already present
				const exists = this.state.conversations.find(c => c.id === conversation.id);
				if (!exists) {
					const current_character_id = characterManager.getCharacter()?.id;
					if (current_character_id) {
						const list_item = conversationDetailsToListItem(conversation, current_character_id);
						this.state.conversations.unshift(list_item);
					}
				}

				return conversation;
			}

			// No existing conversation: create a virtual one (negative ID, not persisted)
			const virtual_id = Date.now() * -1;
			const current_character = characterManager.getCharacter();

			const virtual_conversation: ConversationDetails = {
				id: virtual_id,
				type: data.type,
				group_name: null,
				participants: [
					{ id: data.other_character_id, name: data.other_character_name || '' }
				],
				messages: [],
				unread_count: 0,
				created_by: {
					id: current_character?.id || 0,
					name: current_character?.name || ''
				},
				created_at: new Date(),
				updated_at: new Date()
			};

			// Add virtual conversation to list
			const current_character_id = current_character?.id;
			if (current_character_id) {
				const list_item = conversationDetailsToListItem(virtual_conversation, current_character_id);
				this.state.conversations.unshift(list_item);
			}

			return virtual_conversation;
		} catch (err) {
			this.state.error_message = `Error finding/creating conversation: ${(err as Error).message}`;
			console.error('Error finding/creating conversation:', err);
			throw err;
		} finally {
			this.state.is_loading = false;
		}
	};

	// Read/Unread
	markAsRead = async (conversation_id: number) => {
		// Skip for virtual conversations (not yet persisted)
		if (conversation_id < 0) return;

		try {
			await fetch(`/api/private-messages/conversations/${conversation_id}/read`, {
				method: 'PUT'
			});

			// Update local conversation state
			const conversation = this.state.conversations.find(c => c.id === conversation_id);
			if (conversation) {
				conversation.unread_count = 0;
			}

			// Update unread counts
			await this.updateUnreadCounts();
		} catch (err) {
			console.error('Error marking as read:', err);
		}
	};

	markAsUnread = async (conversation_id: number) => {
		// Skip for virtual conversations (not yet persisted)
		if (conversation_id < 0) return;

		try {
			await fetch(`/api/private-messages/conversations/${conversation_id}/unread`, {
				method: 'PUT'
			});

			// Update local conversation state (set to 1 to indicate unread)
			const conversation = this.state.conversations.find(c => c.id === conversation_id);
			if (conversation) {
				conversation.unread_count = 1;
			}

			// Update unread counts
			await this.updateUnreadCounts();
		} catch (err) {
			console.error('Error marking as unread:', err);
		}
	};

	/**
	 * Leave or delete a conversation (soft-delete via left_at)
	 */
	leaveConversation = async (conversation_id: number): Promise<void> => {
		try {
			const response = await fetch(
				`/api/private-messages/conversations/${conversation_id}`,
				{
					method: 'DELETE',
					headers: { 'Content-Type': 'application/json' }
				}
			);

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.message || 'Errore durante l\'uscita dal gruppo');
			}

			// Rimuovere la conversazione dallo stato locale
			this.state.conversations = this.state.conversations.filter((c) => c.id !== conversation_id);

			// Se è la conversazione selezionata, deselezionarla
			if (this.state.current_conversation?.id === conversation_id) {
				this.state.current_conversation = null;
				this.state.messages = [];
			}

			// Ricaricare le conversazioni per aggiornare i conteggi
			await this.loadConversations();
		} catch (error) {
			console.error('Error leaving group:', error);
			throw error;
		}
	};

	/**
	 * Add participants to a group conversation
	 */
	addParticipantsToConversation = async (
		conversation_id: number,
		participant_ids: number[]
	): Promise<void> => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const response = await fetch(
				`/api/private-messages/conversations/${conversation_id}/participants`,
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ participant_ids })
				}
			);

			if (!response.ok) {
				const error_data = await response.json();
				throw new Error(error_data.message || `HTTP ${response.status}`);
			}

			const result = await response.json();
			const updated_conversation = result.data;

			// Update current conversation if viewing it
			if (this.state.current_conversation?.id === conversation_id) {
				this.state.current_conversation = updated_conversation;
				this.state.messages = updated_conversation.messages;
			}

			// Update conversation in list
			const current_character_id = characterManager.getCharacter()?.id;
			if (current_character_id) {
				const list_item = conversationDetailsToListItem(
					updated_conversation,
					current_character_id
				);
				const idx = this.state.conversations.findIndex((c) => c.id === conversation_id);
				if (idx >= 0) {
					this.state.conversations[idx] = list_item;
				}
			}

			toastsManager.showToast('Partecipanti aggiunti con successo', 'success');
		} catch (err) {
			this.state.error_message = `Errore aggiungendo partecipanti: ${(err as Error).message}`;
			console.error('Error adding participants:', err);
			toastsManager.showToast((err as Error).message, 'error');
			throw err;
		} finally {
			this.state.is_loading = false;
		}
	};

	/**
	 * Rename a group conversation
	 */
	renameConversation = async (conversation_id: number, new_group_name: string): Promise<void> => {
		try {
			const response = await fetch(
				`/api/private-messages/conversations/${conversation_id}`,
				{
					method: 'PATCH',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ group_name: new_group_name })
				}
			);

			if (!response.ok) {
				const error_data = await response.json();
				throw new Error(error_data.message || `HTTP ${response.status}`);
			}

			// Update current conversation state
			if (this.state.current_conversation?.id === conversation_id) {
				this.state.current_conversation.group_name = new_group_name;
			}

			// Update conversation in list
			const idx = this.state.conversations.findIndex((c) => c.id === conversation_id);
			if (idx >= 0) {
				this.state.conversations[idx].group_name = new_group_name;
			}

			toastsManager.showToast('Nome conversazione aggiornato', 'success');
		} catch (err) {
			console.error('Error renaming conversation:', err);
			toastsManager.showToast((err as Error).message, 'error');
			throw err;
		}
	};

	// Report
	reportMessage = async (message_id: number, reason: string) => {
		try {
			const response = await fetch(`/api/private-messages/messages/${message_id}/report`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ reason })
			});

			if (!response.ok) {
				const error_data = await response.json();
				throw new Error(error_data.message || `HTTP ${response.status}`);
			}

			return await response.json();
		} catch (err) {
			console.error('Error reporting message:', err);
			throw err;
		}
	};

	// Unread counts
	updateUnreadCounts = async () => {
		try {
			const response = await fetch('/api/private-messages/unread-count');

			if (response.ok) {
				const data = await response.json();
				this.state.unread_counts = data.data;
			}
		} catch (err) {
			console.error('Error updating unread counts:', err);
		}
	};

	// SSE Connection
	connectSSE = () => {
		if (this.state.sse_connection) {
			return; // Already connected
		}

		try {
			const event_source = new EventSource('/api/private-messages/stream');

			event_source.addEventListener('connected', () => {
				this.state.sse_connected = true;
				console.log('SSE connection established');
			});

			event_source.addEventListener('new_message', (e: Event) => {
				const event = e as MessageEvent;
				try {
					const data = JSON.parse(event.data);
					this.handleNewMessage(data);
				} catch (err) {
					console.error('Error parsing new_message event:', err);
				}
			});

			event_source.addEventListener('unread_count_update', (e: Event) => {
				const event = e as MessageEvent;
				try {
					const data = JSON.parse(event.data);
					this.handleUnreadCountUpdate(data);
				} catch (err) {
					console.error('Error parsing unread_count_update event:', err);
				}
			});

			event_source.onerror = () => {
				this.state.sse_connected = false;
				console.error('SSE connection error, attempting reconnect');
				this.disconnectSSE();

				// Attempt reconnect after 5 seconds
				setTimeout(() => {
					if (!this.state.sse_connection) {
						this.connectSSE();
					}
				}, 5000);
			};

			this.state.sse_connection = event_source;
		} catch (err) {
			console.error('Error creating SSE connection:', err);
		}
	};

	disconnectSSE = () => {
		if (this.state.sse_connection) {
			this.state.sse_connection.close();
			this.state.sse_connection = null;
			this.state.sse_connected = false;
		}
	};

	// SSE Event Handlers
	private handleNewMessage = (data: any) => {
		// Parse dates in the message data
		const parsed_data = parseDates(data);
		const { conversation_id, message, unread_counts } = parsed_data;

		// Check if we're actively viewing this conversation
		const is_viewing_conversation =
			this.state.current_view === 'conversation' &&
			this.state.current_conversation?.id === conversation_id;

		// Update unread counts with proper type conversion
		// Don't update if we're viewing the conversation (will be marked as read automatically)
		if (!is_viewing_conversation) {
			this.state.unread_counts = {
				in_game: Number(unread_counts.in_game) || 0,
				off_game: Number(unread_counts.off_game) || 0,
				total: Number(unread_counts.total) || 0
			};
		}

		// If in current conversation, replace optimistic message or add new message
		if (this.state.current_conversation?.id === conversation_id) {
			// Check if message already exists (to avoid duplicates from multiple sources)
			const existing_idx = this.state.messages.findIndex(m => m.id === message.id);

			if (existing_idx >= 0) {
				// Message already exists, update it in place
				const new_messages = [...this.state.messages];
				new_messages[existing_idx] = message;
				this.state.messages = new_messages;
			} else {
				// Look for optimistic message (negative ID) from this sender to replace
				const optimistic_idx = this.state.messages.findIndex(
					m => m.id < 0 && m.sender.id === message.sender.id
				);

				if (optimistic_idx >= 0) {
					// Replace optimistic message with real one
					const new_messages = [...this.state.messages];
					new_messages[optimistic_idx] = message;
					this.state.messages = new_messages;
				} else {
					// New message from other user
					this.state.messages = [...this.state.messages, message];

					// Mark conversation as read if we're actively viewing it
					if (this.state.current_view === 'conversation') {
						this.markAsRead(conversation_id);
					}
				}
			}
		}

		// Update conversation in list (if exists)
		const conversation_idx = this.state.conversations.findIndex(c => c.id === conversation_id);
		if (conversation_idx >= 0) {
			const conversation = this.state.conversations.splice(conversation_idx, 1)[0];

			// Update unread count if not viewing this conversation
			if (this.state.current_conversation?.id !== conversation_id) {
				conversation.unread_count = (conversation.unread_count || 0) + 1;
			}

			// Update last message info (strip HTML for the compact preview)
			conversation.last_message_text = htmlToPlainText(message.message).substring(0, 100);
			conversation.last_message_sender = message.sender.name;
			conversation.last_message_at = message.created_at || new Date();
			conversation.updated_at = message.created_at || new Date();

			// Move to top
			this.state.conversations.unshift(conversation);
		}

		// Show browser notification
		this.showBrowserNotification(message);

		// Show toast if not visible
		if (this.state.current_view !== 'conversation' || this.state.current_conversation?.id !== conversation_id) {
			// Toast would be shown by component listening to store
		}
	};

	private handleUnreadCountUpdate = (data: any) => {
		this.state.unread_counts = {
			in_game: Number(data.in_game) || 0,
			off_game: Number(data.off_game) || 0,
			total: Number(data.total) || 0
		};
	};

	// Browser Notifications
	requestNotificationPermission = async (): Promise<boolean> => {
		const permission = await notificationManager.requestPermission();
		return permission === 'granted';
	};

	showBrowserNotification = (message: PrivateMessage) => {
		// Don't show if tab is in focus
		if (notificationManager.isTabVisible()) {
			return;
		}

		// Don't show if we're currently viewing this conversation
		if (this.state.current_view === 'conversation' && this.state.current_conversation?.id === message.conversation_id) {
			return;
		}

		const sender_name = message.sender.name;
		const plain_message = htmlToPlainText(message.message);
		const truncated_message = plain_message.length > 100 ? plain_message.substring(0, 100) + '...' : plain_message;

		notificationManager.showNotification({
			title: 'Nuovo Messaggio',
			body: `${sender_name}: ${truncated_message}`,
			icon: '/favicon.png',
			tag: `pm-${message.conversation_id}-${message.id}`,
			onClick: () => {
				this.showConversation(message.conversation_id);
			}
		});
	};

	// Utility
	clearError = () => {
		this.state.error_message = null;
	};

	setSearchQuery = (query: string) => {
		this.state.search_query = query;
	};

	// Set current message type and reload conversations
	setCurrentType = (type: PrivateMessageType) => {
		this.state.current_type = type;
		this.loadConversations();
	};

	// Prepend messages (for lazy loading)
	prependMessages = (messages: PrivateMessage[], has_more: boolean) => {
		this.state.messages = [...messages, ...this.state.messages];
		this.state.has_more_messages = has_more;
	};

	reset = () => {
		this.state.current_view = 'list';
		this.state.current_type = DEFAULT_VIEW;
		this.state.conversations = [];
		this.state.current_conversation = null;
		this.state.messages = [];
		this.state.is_loading = false;
		this.state.is_initial_load = true;
		this.state.error_message = null;
		this.state.search_query = '';
		this.state.has_more_messages = false;
		this.state.compose_recipient_ids = [];
		this.state.compose_type = DEFAULT_MESSAGE_TYPE_FROM_EXTERNAL;
		this.disconnectSSE();
	};

	// For debugging: expose state snapshot
	getStateSnapshot = () => {
		return $state.snapshot(this.state);
	};
}

// Singleton instance
export const privateMessagingManager = new PrivateMessagingManager();
