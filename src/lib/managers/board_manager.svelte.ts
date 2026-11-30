/**
 * Board Manager - centralized state management for the board (forum) system.
 * Handles sections, threads, messages, SSE connection and navigation.
 */

import type {
	BoardSectionResponse,
	BoardThreadListItem,
	BoardThreadDetailResponse,
	BoardMessageResponse,
	BoardSSENewMessageData,
	BoardSSEUnreadCountData,
	CreateSectionPayload,
	UpdateSectionPayload,
	CreateThreadPayload,
	UpdateThreadPayload,
	CreateReplyPayload,
	UpdateReplyPayload,
	UpdateOrderPayload,
	UpdatePinnedThreadOrderPayload,
	ToggleNotificationsPayload,
	ReportPayload
} from '$lib/types/board';
import { BOARD_DEFAULT_THREADS_PER_PAGE, BOARD_MAX_UNREAD_BADGE_DISPLAY } from '$lib/config/board';
import { characterManager } from '$lib/managers/character_manager.svelte';
import { toastsManager } from '$lib/managers/toasts_manager.svelte';

/** Board view types for internal navigation */
export type BoardView =
	| 'sections'
	| 'section_detail'
	| 'thread_detail'
	| 'create_thread'
	| 'edit_thread'
	| 'create_section'
	| 'edit_section'
	| 'order_sections'
	| 'order_threads';

/** Convert date strings from API to Date objects recursively */
const parseDates = (obj: unknown): unknown => {
	if (!obj) return obj;
	if (Array.isArray(obj)) {
		return obj.map(parseDates);
	}
	if (typeof obj === 'object') {
		const result: Record<string, unknown> = {};
		for (const key in obj as Record<string, unknown>) {
			const value = (obj as Record<string, unknown>)[key];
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

interface BoardState {
	current_view: BoardView;
	sections: BoardSectionResponse[];
	current_section: BoardSectionResponse | null;
	current_thread: BoardThreadDetailResponse | null;
	threads: BoardThreadListItem[];
	threads_total_count: number;
	threads_page: number;
	threads_per_page: number;
	search_query: string;
	is_loading: boolean;
	is_initial_load: boolean;
	error_message: string | null;
	sse_connection: EventSource | null;
	sse_connected: boolean;
	editing_section: BoardSectionResponse | null;
	editing_thread_id: number | null;
	order_items: Array<{ id: number; title: string }>;
	order_context: 'macrosections' | 'subsections' | 'pinned_threads' | null;
	order_parent_id: number | null;
}

const INITIAL_STATE: BoardState = {
	current_view: 'sections',
	sections: [],
	current_section: null,
	current_thread: null,
	threads: [],
	threads_total_count: 0,
	threads_page: 1,
	threads_per_page: BOARD_DEFAULT_THREADS_PER_PAGE,
	search_query: '',
	is_loading: false,
	is_initial_load: true,
	error_message: null,
	sse_connection: null,
	sse_connected: false,
	editing_section: null,
	editing_thread_id: null,
	order_items: [],
	order_context: null,
	order_parent_id: null
};

/**
 * Board Manager singleton -- manages all board state and API interactions
 */
class BoardManager {
	private state = $state<BoardState>({ ...INITIAL_STATE });

	// -- Getters --
	get current_view() { return this.state.current_view; }
	get sections() { return this.state.sections; }
	get current_section() { return this.state.current_section; }
	get current_thread() { return this.state.current_thread; }
	get threads() { return this.state.threads; }
	get threads_total_count() { return this.state.threads_total_count; }
	get threads_page() { return this.state.threads_page; }
	get threads_per_page() { return this.state.threads_per_page; }
	get search_query() { return this.state.search_query; }
	get is_loading() { return this.state.is_loading; }
	get is_initial_load() { return this.state.is_initial_load; }
	get error_message() { return this.state.error_message; }
	get sse_connected() { return this.state.sse_connected; }
	get editing_section() { return this.state.editing_section; }
	get editing_thread_id() { return this.state.editing_thread_id; }
	get order_items() { return this.state.order_items; }
	get order_context() { return this.state.order_context; }
	get order_parent_id() { return this.state.order_parent_id; }

	// ================================================================
	// Navigation
	// ================================================================

	/** Navigate to sections list */
	showSections = () => {
		this.state.current_view = 'sections';
		this.state.current_section = null;
		this.state.current_thread = null;
		this.state.threads = [];
		this.state.search_query = '';
		this.clearError();
		this.loadSections();
	};

	/** Navigate to a section's thread list */
	showSectionDetail = (section: BoardSectionResponse) => {
		this.state.current_view = 'section_detail';
		this.state.current_section = section;
		this.state.current_thread = null;
		this.state.threads = [];
		this.state.threads_page = 1;
		this.state.search_query = '';
		this.clearError();
		this.loadThreads(section.id);
	};

	/** Navigate to thread detail */
	showThreadDetail = (thread_id: number) => {
		this.state.current_view = 'thread_detail';
		this.state.current_thread = null;
		this.clearError();
		this.loadThread(thread_id);
	};

	/** Navigate to create thread form */
	showCreateThread = () => {
		this.state.current_view = 'create_thread';
		this.clearError();
	};

	/** Navigate to edit thread form */
	showEditThread = (thread_id: number) => {
		this.state.editing_thread_id = thread_id;
		this.state.current_view = 'edit_thread';
		this.clearError();
	};

	/** Navigate to create section form */
	showCreateSection = (parent_section?: BoardSectionResponse) => {
		this.state.editing_section = null;
		this.state.order_parent_id = parent_section?.id ?? null;
		this.state.current_view = 'create_section';
		this.clearError();
	};

	/** Navigate to edit section form */
	showEditSection = (section: BoardSectionResponse) => {
		this.state.editing_section = section;
		this.state.current_view = 'edit_section';
		this.clearError();
	};

	/** Navigate to order view for macrosections */
	showOrderMacrosections = () => {
		const items = this.state.sections.map(s => ({ id: s.id, title: s.title }));
		this.state.order_items = items;
		this.state.order_context = 'macrosections';
		this.state.order_parent_id = null;
		this.state.current_view = 'order_sections';
		this.clearError();
	};

	/** Navigate to order view for subsections of a macrosection */
	showOrderSubsections = (macrosection: BoardSectionResponse) => {
		const items = (macrosection.subsections ?? []).map(s => ({ id: s.id, title: s.title }));
		this.state.order_items = items;
		this.state.order_context = 'subsections';
		this.state.order_parent_id = macrosection.id;
		this.state.current_view = 'order_sections';
		this.clearError();
	};

	/** Navigate to order view for pinned threads */
	showOrderPinnedThreads = () => {
		const pinned = this.state.threads.filter(t => t.is_pinned);
		const items = pinned.map(t => ({ id: t.id, title: t.title }));
		this.state.order_items = items;
		this.state.order_context = 'pinned_threads';
		this.state.current_view = 'order_threads';
		this.clearError();
	};

	// ================================================================
	// Data Loading
	// ================================================================

	/** Load all sections with subsections */
	loadSections = async () => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const response = await fetch('/api/board/sections');
			if (!response.ok) {
				throw new Error(`HTTP ${response.status}`);
			}

			const data = await response.json();
			this.state.sections = parseDates(data) as BoardSectionResponse[];
		} catch (err) {
			this.state.error_message = `Errore nel caricamento delle sezioni: ${(err as Error).message}`;
			console.error('Error loading board sections:', err);
		} finally {
			this.state.is_loading = false;
			this.state.is_initial_load = false;
		}
	};

	/** Load threads for a section */
	loadThreads = async (section_id: number, page?: number, per_page?: number, search?: string) => {
		this.state.is_loading = true;
		this.clearError();

		const actual_page = page ?? this.state.threads_page;
		const actual_per_page = per_page ?? this.state.threads_per_page;
		const actual_search = search ?? this.state.search_query;

		try {
			const params = new URLSearchParams();
			params.set('section_id', section_id.toString());
			params.set('page', actual_page.toString());
			params.set('per_page', actual_per_page.toString());
			if (actual_search) {
				params.set('search', actual_search);
			}

			const response = await fetch(`/api/board/threads?${params.toString()}`);
			if (!response.ok) {
				throw new Error(`HTTP ${response.status}`);
			}

			const data = await response.json();
			const parsed = parseDates(data) as {
				threads: BoardThreadListItem[];
				total_count: number;
				page: number;
				per_page: number;
			};

			this.state.threads = parsed.threads;
			this.state.threads_total_count = parsed.total_count;
			this.state.threads_page = parsed.page;
			this.state.threads_per_page = parsed.per_page;
		} catch (err) {
			this.state.error_message = `Errore nel caricamento dei thread: ${(err as Error).message}`;
			console.error('Error loading board threads:', err);
		} finally {
			this.state.is_loading = false;
		}
	};

	/** Load a single thread with messages */
	loadThread = async (thread_id: number, page?: number) => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const params = new URLSearchParams();
			if (page) {
				params.set('page', page.toString());
			}

			const url = `/api/board/threads/${thread_id}${params.toString() ? `?${params.toString()}` : ''}`;
			const response = await fetch(url);
			if (!response.ok) {
				throw new Error(`HTTP ${response.status}`);
			}

			const data = await response.json();
			this.state.current_thread = parseDates(data) as BoardThreadDetailResponse;
		} catch (err) {
			this.state.error_message = `Errore nel caricamento del thread: ${(err as Error).message}`;
			console.error('Error loading board thread:', err);
		} finally {
			this.state.is_loading = false;
		}
	};

	// ================================================================
	// Sections CRUD
	// ================================================================

	/** Create a new section */
	createSection = async (payload: CreateSectionPayload): Promise<boolean> => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const response = await fetch('/api/board/sections', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});

			if (!response.ok) {
				const err_data = await response.json();
				throw new Error(err_data.message || `HTTP ${response.status}`);
			}

			toastsManager.showToast('Sezione creata con successo', 'success');
			await this.loadSections();
			this.state.current_view = 'sections';
			return true;
		} catch (err) {
			this.state.error_message = `Errore nella creazione: ${(err as Error).message}`;
			console.error('Error creating board section:', err);
			return false;
		} finally {
			this.state.is_loading = false;
		}
	};

	/** Update an existing section */
	updateSection = async (id: number, payload: UpdateSectionPayload): Promise<boolean> => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const response = await fetch(`/api/board/sections/${id}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});

			if (!response.ok) {
				const err_data = await response.json();
				throw new Error(err_data.message || `HTTP ${response.status}`);
			}

			toastsManager.showToast('Sezione aggiornata', 'success');
			await this.loadSections();
			this.state.current_view = 'sections';
			return true;
		} catch (err) {
			this.state.error_message = `Errore nell'aggiornamento: ${(err as Error).message}`;
			console.error('Error updating board section:', err);
			return false;
		} finally {
			this.state.is_loading = false;
		}
	};

	/** Delete a section */
	deleteSection = async (id: number): Promise<boolean> => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const response = await fetch(`/api/board/sections/${id}`, { method: 'DELETE' });
			if (!response.ok) {
				const err_data = await response.json();
				throw new Error(err_data.message || `HTTP ${response.status}`);
			}

			toastsManager.showToast('Sezione eliminata', 'success');
			await this.loadSections();
			return true;
		} catch (err) {
			this.state.error_message = `Errore nell'eliminazione: ${(err as Error).message}`;
			console.error('Error deleting board section:', err);
			return false;
		} finally {
			this.state.is_loading = false;
		}
	};

	/** Update section ordering */
	updateSectionOrder = async (payload: UpdateOrderPayload): Promise<boolean> => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const response = await fetch('/api/board/sections/order', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});

			if (!response.ok) {
				const err_data = await response.json();
				throw new Error(err_data.message || `HTTP ${response.status}`);
			}

			toastsManager.showToast('Ordine aggiornato', 'success');
			await this.loadSections();
			this.state.current_view = 'sections';
			return true;
		} catch (err) {
			this.state.error_message = `Errore nel riordinamento: ${(err as Error).message}`;
			console.error('Error updating section order:', err);
			return false;
		} finally {
			this.state.is_loading = false;
		}
	};

	// ================================================================
	// Moderators
	// ================================================================

	/** Add a moderator to a section */
	addModerator = async (section_id: number, character_id: number): Promise<boolean> => {
		try {
			const response = await fetch(`/api/board/sections/${section_id}/moderators`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ character_id })
			});

			if (!response.ok) {
				const err_data = await response.json();
				throw new Error(err_data.message || `HTTP ${response.status}`);
			}

			toastsManager.showToast('Moderatore aggiunto', 'success');
			return true;
		} catch (err) {
			toastsManager.showToast((err as Error).message, 'error');
			return false;
		}
	};

	/** Remove a moderator from a section */
	removeModerator = async (section_id: number, character_id: number): Promise<boolean> => {
		try {
			const response = await fetch(`/api/board/sections/${section_id}/moderators/${character_id}`, {
				method: 'DELETE'
			});

			if (!response.ok) {
				const err_data = await response.json();
				throw new Error(err_data.message || `HTTP ${response.status}`);
			}

			toastsManager.showToast('Moderatore rimosso', 'success');
			return true;
		} catch (err) {
			toastsManager.showToast((err as Error).message, 'error');
			return false;
		}
	};

	// ================================================================
	// Threads CRUD
	// ================================================================

	/** Create a new thread */
	createThread = async (payload: CreateThreadPayload): Promise<boolean> => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const response = await fetch('/api/board/threads', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});

			if (!response.ok) {
				const err_data = await response.json();
				throw new Error(err_data.message || `HTTP ${response.status}`);
			}

			const result = await response.json();
			toastsManager.showToast('Thread creato con successo', 'success');

			// Navigate to the new thread
			this.showThreadDetail(result.id);
			return true;
		} catch (err) {
			this.state.error_message = `Errore nella creazione del thread: ${(err as Error).message}`;
			console.error('Error creating board thread:', err);
			return false;
		} finally {
			this.state.is_loading = false;
		}
	};

	/** Update a thread */
	updateThread = async (id: number, payload: UpdateThreadPayload): Promise<boolean> => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const response = await fetch(`/api/board/threads/${id}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});

			if (!response.ok) {
				const err_data = await response.json();
				throw new Error(err_data.message || `HTTP ${response.status}`);
			}

			toastsManager.showToast('Thread aggiornato', 'success');

			// Reload the thread to get updated data
			this.showThreadDetail(id);
			return true;
		} catch (err) {
			this.state.error_message = `Errore nell'aggiornamento: ${(err as Error).message}`;
			console.error('Error updating board thread:', err);
			return false;
		} finally {
			this.state.is_loading = false;
		}
	};

	/** Soft delete a thread */
	deleteThread = async (id: number): Promise<boolean> => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const response = await fetch(`/api/board/threads/${id}`, { method: 'DELETE' });
			if (!response.ok) {
				const err_data = await response.json();
				throw new Error(err_data.message || `HTTP ${response.status}`);
			}

			toastsManager.showToast('Thread eliminato', 'success');

			// Go back to section
			if (this.state.current_section) {
				this.showSectionDetail(this.state.current_section);
			} else {
				this.showSections();
			}
			return true;
		} catch (err) {
			this.state.error_message = `Errore nell'eliminazione: ${(err as Error).message}`;
			console.error('Error deleting board thread:', err);
			return false;
		} finally {
			this.state.is_loading = false;
		}
	};

	/** Update pinned thread ordering */
	updatePinnedThreadOrder = async (payload: UpdatePinnedThreadOrderPayload): Promise<boolean> => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const response = await fetch('/api/board/threads/order', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});

			if (!response.ok) {
				const err_data = await response.json();
				throw new Error(err_data.message || `HTTP ${response.status}`);
			}

			toastsManager.showToast('Ordine aggiornato', 'success');

			// Reload threads
			if (this.state.current_section) {
				this.showSectionDetail(this.state.current_section);
			}
			return true;
		} catch (err) {
			this.state.error_message = `Errore nel riordinamento: ${(err as Error).message}`;
			console.error('Error updating pinned thread order:', err);
			return false;
		} finally {
			this.state.is_loading = false;
		}
	};

	// ================================================================
	// Replies CRUD
	// ================================================================

	/** Create a reply in the current thread */
	createReply = async (thread_id: number, payload: CreateReplyPayload): Promise<boolean> => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const response = await fetch(`/api/board/threads/${thread_id}/replies`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});

			if (!response.ok) {
				const err_data = await response.json();
				throw new Error(err_data.message || `HTTP ${response.status}`);
			}

			// Reload thread to show the new reply
			await this.loadThread(thread_id, this.state.current_thread?.page);
			return true;
		} catch (err) {
			this.state.error_message = `Errore nell'invio della risposta: ${(err as Error).message}`;
			console.error('Error creating board reply:', err);
			return false;
		} finally {
			this.state.is_loading = false;
		}
	};

	/** Update a reply */
	updateReply = async (thread_id: number, reply_id: number, payload: UpdateReplyPayload): Promise<boolean> => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const response = await fetch(`/api/board/threads/${thread_id}/replies/${reply_id}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});

			if (!response.ok) {
				const err_data = await response.json();
				throw new Error(err_data.message || `HTTP ${response.status}`);
			}

			toastsManager.showToast('Risposta aggiornata', 'success');
			await this.loadThread(thread_id, this.state.current_thread?.page);
			return true;
		} catch (err) {
			this.state.error_message = `Errore nell'aggiornamento: ${(err as Error).message}`;
			console.error('Error updating board reply:', err);
			return false;
		} finally {
			this.state.is_loading = false;
		}
	};

	/** Soft delete a reply */
	deleteReply = async (thread_id: number, reply_id: number): Promise<boolean> => {
		this.state.is_loading = true;
		this.clearError();

		try {
			const response = await fetch(`/api/board/threads/${thread_id}/replies/${reply_id}`, {
				method: 'DELETE'
			});

			if (!response.ok) {
				const err_data = await response.json();
				throw new Error(err_data.message || `HTTP ${response.status}`);
			}

			toastsManager.showToast('Risposta eliminata', 'success');
			await this.loadThread(thread_id, this.state.current_thread?.page);
			return true;
		} catch (err) {
			this.state.error_message = `Errore nell'eliminazione: ${(err as Error).message}`;
			console.error('Error deleting board reply:', err);
			return false;
		} finally {
			this.state.is_loading = false;
		}
	};

	// ================================================================
	// Notifications & Read Status
	// ================================================================

	/** Toggle section notifications */
	toggleSectionNotifications = async (section_id: number, enabled: boolean): Promise<boolean> => {
		try {
			const payload: ToggleNotificationsPayload = { enabled };
			const response = await fetch(`/api/board/sections/${section_id}/notifications`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});

			if (!response.ok) {
				throw new Error(`HTTP ${response.status}`);
			}

			// Update local section state
			this.updateLocalSectionNotification(section_id, enabled);
			return true;
		} catch (err) {
			console.error('Error toggling section notifications:', err);
			return false;
		}
	};

	/** Toggle thread notifications */
	toggleThreadNotifications = async (thread_id: number, enabled: boolean): Promise<boolean> => {
		try {
			const payload: ToggleNotificationsPayload = { enabled };
			const response = await fetch(`/api/board/threads/${thread_id}/notifications`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});

			if (!response.ok) {
				throw new Error(`HTTP ${response.status}`);
			}

			// Update local thread state
			const thread = this.state.threads.find(t => t.id === thread_id);
			if (thread) {
				thread.notifications_enabled = enabled;
			}
			return true;
		} catch (err) {
			console.error('Error toggling thread notifications:', err);
			return false;
		}
	};

	/** Mark thread as read */
	markThreadRead = async (thread_id: number): Promise<void> => {
		try {
			await fetch(`/api/board/threads/${thread_id}/read`, { method: 'POST' });

			// Update local unread count
			const thread = this.state.threads.find(t => t.id === thread_id);
			if (thread) {
				thread.unread_count = 0;
			}
		} catch (err) {
			console.error('Error marking thread as read:', err);
		}
	};

	/** Mark thread as unread */
	markThreadUnread = async (thread_id: number): Promise<void> => {
		try {
			await fetch(`/api/board/threads/${thread_id}/unread`, { method: 'POST' });

			// Update local unread count to 1 to indicate unread
			const thread = this.state.threads.find(t => t.id === thread_id);
			if (thread) {
				thread.unread_count = 1;
			}
		} catch (err) {
			console.error('Error marking thread as unread:', err);
		}
	};

	/** Mark all threads in a section as read */
	markSectionRead = async (section_id: number): Promise<void> => {
		try {
			await fetch(`/api/board/sections/${section_id}/read`, { method: 'POST' });
			this.updateSectionUnreadCount(section_id, 0);
		} catch (err) {
			console.error('Error marking section as read:', err);
		}
	};

	/** Mark all threads in a section as unread */
	markSectionUnread = async (section_id: number): Promise<void> => {
		try {
			await fetch(`/api/board/sections/${section_id}/unread`, { method: 'POST' });
			this.updateSectionUnreadCount(section_id, 1);
		} catch (err) {
			console.error('Error marking section as unread:', err);
		}
	};

	/** Update unread count for a section in the local state */
	private updateSectionUnreadCount = (section_id: number, count: number): void => {
		for (const macro of this.state.sections) {
			if (macro.id === section_id) {
				macro.unread_count = count;
				if (macro.subsections) {
					for (const sub of macro.subsections) {
						sub.unread_count = count;
					}
				}
				return;
			}
			if (macro.subsections) {
				const sub = macro.subsections.find(s => s.id === section_id);
				if (sub) {
					sub.unread_count = count;
					macro.unread_count = macro.subsections.reduce((sum, s) => sum + s.unread_count, 0);
					return;
				}
			}
		}
	};

	/** Report a message */
	reportMessage = async (payload: ReportPayload): Promise<boolean> => {
		try {
			const response = await fetch('/api/board/reports', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});

			if (!response.ok) {
				const err_data = await response.json();
				throw new Error(err_data.message || `HTTP ${response.status}`);
			}

			toastsManager.showToast('Segnalazione inviata', 'success');
			return true;
		} catch (err) {
			toastsManager.showToast((err as Error).message, 'error');
			return false;
		}
	};

	// ================================================================
	// Search & Pagination
	// ================================================================

	/** Update search query and reload threads */
	setSearchQuery = (query: string) => {
		this.state.search_query = query;
		this.state.threads_page = 1;
		if (this.state.current_section) {
			this.loadThreads(this.state.current_section.id, 1, this.state.threads_per_page, query);
		}
	};

	/** Change page and reload threads */
	goToPage = (page: number) => {
		this.state.threads_page = page;
		if (this.state.current_section) {
			this.loadThreads(this.state.current_section.id, page);
		}
	};

	/** Change per page and reload threads */
	setPerPage = (per_page: number) => {
		this.state.threads_per_page = per_page;
		this.state.threads_page = 1;
		if (this.state.current_section) {
			this.loadThreads(this.state.current_section.id, 1, per_page);
		}
	};

	/** Change message page in thread detail */
	goToMessagePage = (page: number) => {
		if (this.state.current_thread) {
			this.loadThread(this.state.current_thread.thread.id, page);
		}
	};

	// ================================================================
	// SSE Connection
	// ================================================================

	/** Establish SSE connection for board notifications */
	connectSSE = () => {
		if (this.state.sse_connection) {
			return;
		}

		try {
			const event_source = new EventSource('/api/board/stream');

			event_source.addEventListener('connected', () => {
				this.state.sse_connected = true;
			});

			event_source.addEventListener('new_message', (e: Event) => {
				const event = e as MessageEvent;
				try {
					const data = JSON.parse(event.data) as BoardSSENewMessageData;
					this.handleNewMessage(data);
				} catch (err) {
					console.error('Error parsing board new_message event:', err);
				}
			});

			event_source.addEventListener('unread_count_update', (e: Event) => {
				const event = e as MessageEvent;
				try {
					const data = JSON.parse(event.data) as BoardSSEUnreadCountData;
					this.handleUnreadCountUpdate(data);
				} catch (err) {
					console.error('Error parsing board unread_count_update event:', err);
				}
			});

			event_source.onerror = () => {
				this.state.sse_connected = false;
				console.error('Board SSE connection error, attempting reconnect');
				this.disconnectSSE();

				setTimeout(() => {
					if (!this.state.sse_connection) {
						this.connectSSE();
					}
				}, 5000);
			};

			this.state.sse_connection = event_source;
		} catch (err) {
			console.error('Error creating board SSE connection:', err);
		}
	};

	/** Disconnect SSE */
	disconnectSSE = () => {
		if (this.state.sse_connection) {
			this.state.sse_connection.close();
			this.state.sse_connection = null;
			this.state.sse_connected = false;
		}
	};

	// ================================================================
	// SSE Event Handlers
	// ================================================================

	/** Handle incoming new_message SSE event */
	private handleNewMessage = (data: BoardSSENewMessageData) => {
		// Update unread counts in sections list
		const section = this.findSectionById(data.section_id);
		if (section) {
			section.unread_count = (section.unread_count || 0) + 1;
		}

		// Update unread count in thread list if viewing the same section
		if (this.state.current_view === 'section_detail' && this.state.current_section?.id === data.section_id) {
			const thread = this.state.threads.find(t => t.id === data.thread_id);
			if (thread) {
				thread.unread_count = (thread.unread_count || 0) + 1;
				thread.last_message_at = new Date();
				thread.last_message_preview = data.message_preview;
			}
		}

		// If viewing the same thread, reload to show new message
		if (this.state.current_view === 'thread_detail' && this.state.current_thread?.thread.id === data.thread_id) {
			this.loadThread(data.thread_id, this.state.current_thread?.page);
		}

		// Show toast notification
		const author_name = data.author?.name ?? 'Anonimo';
		const preview = data.message_preview.length > 60
			? data.message_preview.substring(0, 60) + '...'
			: data.message_preview;
		toastsManager.showToast(`${author_name} in "${data.thread_title}": ${preview}`, 'info', 5000);
	};

	/** Handle incoming unread_count_update SSE event */
	private handleUnreadCountUpdate = (data: BoardSSEUnreadCountData) => {
		// Update section unread counts
		for (const [section_id_str, count] of Object.entries(data.section_unreads)) {
			const section_id = parseInt(section_id_str);
			const section = this.findSectionById(section_id);
			if (section) {
				section.unread_count = count;
			}
		}

		// Update thread unread counts
		for (const [thread_id_str, count] of Object.entries(data.thread_unreads)) {
			const thread_id = parseInt(thread_id_str);
			const thread = this.state.threads.find(t => t.id === thread_id);
			if (thread) {
				thread.unread_count = count;
			}
		}
	};

	// ================================================================
	// Helpers
	// ================================================================

	/** Clear error message */
	clearError = () => {
		this.state.error_message = null;
	};

	/** Reset all board state */
	reset = () => {
		this.disconnectSSE();
		Object.assign(this.state, { ...INITIAL_STATE });
	};

	/** Format unread count for badge display */
	formatUnreadCount = (count: number): string => {
		if (count <= 0) return '';
		if (count > BOARD_MAX_UNREAD_BADGE_DISPLAY) return `${BOARD_MAX_UNREAD_BADGE_DISPLAY}+`;
		return count.toString();
	};

	/** Check if current user is admin (for section management) */
	isPrivileged = (): boolean => {
		const character = characterManager.getCharacter();
		if (!character) return false;
		return character.is_admin;
	};

	/** Check if current user is a moderator of a given section */
	isModerator = (section: BoardSectionResponse): boolean => {
		const character = characterManager.getCharacter();
		if (!character) return false;
		if (character.is_master || character.is_admin) return true;
		return section.moderator_characters.some(m => m.id === character.id);
	};

	/** Find a section by ID in the sections tree (including subsections) */
	private findSectionById = (id: number): BoardSectionResponse | null => {
		for (const macro of this.state.sections) {
			if (macro.id === id) return macro;
			if (macro.subsections) {
				const sub = macro.subsections.find(s => s.id === id);
				if (sub) return sub;
			}
		}
		return null;
	};

	/** Update notification state for a section locally */
	private updateLocalSectionNotification = (section_id: number, enabled: boolean) => {
		for (const macro of this.state.sections) {
			if (macro.id === section_id) {
				macro.notifications_enabled = enabled;
				return;
			}
			if (macro.subsections) {
				const sub = macro.subsections.find(s => s.id === section_id);
				if (sub) {
					sub.notifications_enabled = enabled;
					return;
				}
			}
		}
	};
}

export const boardManager = new BoardManager();
