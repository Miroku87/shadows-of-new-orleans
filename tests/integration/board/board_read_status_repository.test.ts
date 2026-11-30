import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { BoardReadStatusRepository } from '$lib/database/repositories/board_read_status_repository';
import { BoardMessageRepository } from '$lib/database/repositories/board_message_repository';
import { BoardThreadRepository } from '$lib/database/repositories/board_thread_repository';
import { BoardSectionRepository } from '$lib/database/repositories/board_section_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { BOARD_SECTION_TYPE } from '$lib/types/board';

describe('BoardReadStatusRepository', () => {
	let read_status_repository: BoardReadStatusRepository;
	let message_repository: BoardMessageRepository;
	let thread_repository: BoardThreadRepository;
	let section_repository: BoardSectionRepository;
	let character_repository: CharacterRepository;
	let created_section_ids: number[] = [];
	let created_thread_ids: number[] = [];
	let created_character_ids: number[] = [];

	beforeEach(() => {
		read_status_repository = new BoardReadStatusRepository();
		message_repository = new BoardMessageRepository();
		thread_repository = new BoardThreadRepository();
		section_repository = new BoardSectionRepository();
		character_repository = new CharacterRepository();
		created_section_ids = [];
		created_thread_ids = [];
		created_character_ids = [];
	});

	afterEach(async () => {
		for (const id of created_thread_ids) {
			try {
				await read_status_repository.deleteByThread(id);
				await thread_repository.hardDelete(id);
			} catch {
				// Already deleted
			}
		}
		for (const id of created_section_ids) {
			try {
				await section_repository.delete(id);
			} catch {
				// Already deleted
			}
		}
		for (const id of created_character_ids) {
			try {
				await character_repository.deleteCharacter(id);
			} catch {
				// Already deleted
			}
		}
	});

	/** Helper to create macrosection + subsection */
	const createTestSections = async () => {
		const macro = await section_repository.create({
			type: BOARD_SECTION_TYPE.MACROSECTION,
			parent_id: null,
			title: `Read Macro ${Date.now()}`
		});
		created_section_ids.push(macro!.id);

		const sub = await section_repository.create({
			type: BOARD_SECTION_TYPE.SUBSECTION,
			parent_id: macro!.id,
			title: `Read Sub ${Date.now()}`
		});
		created_section_ids.push(sub!.id);

		return { macro: macro!, sub: sub! };
	};

	/** Helper to create a test character */
	const createTestCharacter = async (name?: string) => {
		const id = await character_repository.createCharacter({
			email: `board-read-test-${Date.now()}-${Math.random().toString(36).slice(2)}@test.com`,
			password: 'testpassword123',
			name: name ?? `ReadTestChar-${Date.now()}`
		});
		created_character_ids.push(id);
		return id;
	};

	/** Helper to create a thread with first message */
	const createTestThread = async (section_id: number, author_id: number) => {
		const thread = await thread_repository.create({
			section_id,
			author_character_id: author_id,
			title: `Read Thread ${Date.now()}`,
			message_html: '<p>First message</p>'
		});
		if (thread) {
			created_thread_ids.push(thread.id);
		}
		return thread!;
	};

	/** Helper to add a reply to a thread */
	const addReply = async (thread_id: number, author_id: number, content?: string) => {
		const msg = await message_repository.create({
			thread_id,
			author_character_id: author_id,
			message_html: content ?? '<p>Reply</p>'
		});
		return msg!;
	};

	// ===== MARK MESSAGE READ =====

	describe('markMessageRead', () => {
		it('should mark a single message as read', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, char_id);
			const first_msg = await message_repository.getFirstMessage(thread.id);

			await read_status_repository.markMessageRead(char_id, first_msg!.id, thread.id);

			const unread = await read_status_repository.getUnreadCountForThread(char_id, thread.id);
			expect(unread).toBe(0);
		});

		it('should be idempotent (marking same message twice does not throw)', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, char_id);
			const first_msg = await message_repository.getFirstMessage(thread.id);

			await read_status_repository.markMessageRead(char_id, first_msg!.id, thread.id);
			// Should not throw
			await read_status_repository.markMessageRead(char_id, first_msg!.id, thread.id);

			const unread = await read_status_repository.getUnreadCountForThread(char_id, thread.id);
			expect(unread).toBe(0);
		});
	});

	// ===== MARK THREAD READ / UNREAD =====

	describe('markThreadRead', () => {
		it('should mark all messages in a thread as read', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, char_id);
			await addReply(thread.id, char_id);
			await addReply(thread.id, char_id);

			// Before: 3 unread (first msg + 2 replies)
			const before = await read_status_repository.getUnreadCountForThread(char_id, thread.id);
			expect(before).toBe(3);

			await read_status_repository.markThreadRead(char_id, thread.id);

			const after = await read_status_repository.getUnreadCountForThread(char_id, thread.id);
			expect(after).toBe(0);
		});
	});

	describe('markThreadUnread', () => {
		it('should remove all read status entries for a thread', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, char_id);
			await addReply(thread.id, char_id);

			// Mark all as read first
			await read_status_repository.markThreadRead(char_id, thread.id);
			const after_read = await read_status_repository.getUnreadCountForThread(char_id, thread.id);
			expect(after_read).toBe(0);

			// Mark as unread
			await read_status_repository.markThreadUnread(char_id, thread.id);
			const after_unread = await read_status_repository.getUnreadCountForThread(char_id, thread.id);
			expect(after_unread).toBe(2); // first msg + 1 reply
		});
	});

	// ===== UNREAD COUNTS =====

	describe('getUnreadCountForThread', () => {
		it('should count only non-deleted unread messages', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, char_id);
			const reply = await addReply(thread.id, char_id);

			// Soft delete one reply
			await message_repository.softDelete(reply.id);

			// Only first message should count as unread now
			const unread = await read_status_repository.getUnreadCountForThread(char_id, thread.id);
			expect(unread).toBe(1);
		});
	});

	describe('getBulkThreadUnreadCounts', () => {
		it('should return unread counts for multiple threads', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();

			const thread1 = await createTestThread(sub.id, char_id);
			await addReply(thread1.id, char_id); // thread1: 2 messages

			const thread2 = await createTestThread(sub.id, char_id); // thread2: 1 message

			// Mark thread1 as read
			await read_status_repository.markThreadRead(char_id, thread1.id);

			const counts = await read_status_repository.getBulkThreadUnreadCounts(
				char_id,
				[thread1.id, thread2.id]
			);

			expect(counts.get(thread1.id)).toBeUndefined(); // 0, not in map
			expect(counts.get(thread2.id)).toBe(1);
		});

		it('should return empty map for empty input', async () => {
			const char_id = await createTestCharacter();
			const counts = await read_status_repository.getBulkThreadUnreadCounts(char_id, []);
			expect(counts.size).toBe(0);
		});
	});

	describe('getUnreadCountForSection', () => {
		it('should count unread messages across all active threads in a section', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();

			await createTestThread(sub.id, char_id); // 1 message
			await createTestThread(sub.id, char_id); // 1 message

			const unread = await read_status_repository.getUnreadCountForSection(char_id, sub.id);
			expect(unread).toBe(2);
		});

		it('should exclude messages from soft-deleted threads', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();

			await createTestThread(sub.id, char_id);
			const thread2 = await createTestThread(sub.id, char_id);
			await thread_repository.softDelete(thread2.id);

			const unread = await read_status_repository.getUnreadCountForSection(char_id, sub.id);
			expect(unread).toBe(1);
		});

		it('should exclude messages from restricted threads the character cannot view', async () => {
			const { sub } = await createTestSections();
			const author_id = await createTestCharacter();
			const viewer_id = await createTestCharacter();

			// Public thread (visible to everyone)
			await createTestThread(sub.id, author_id);

			// Restricted thread visible only to the author
			const restricted = await createTestThread(sub.id, author_id);
			await thread_repository.setAllowedCharacters(restricted.id, [author_id]);

			// Viewer cannot see the restricted thread, so only the public one counts
			const viewer_unread = await read_status_repository.getUnreadCountForSection(viewer_id, sub.id);
			expect(viewer_unread).toBe(1);

			// Author can see both threads
			const author_unread = await read_status_repository.getUnreadCountForSection(author_id, sub.id);
			expect(author_unread).toBe(2);
		});

		it('should include restricted threads for privileged users', async () => {
			const { sub } = await createTestSections();
			const author_id = await createTestCharacter();
			const privileged_id = await createTestCharacter();

			await createTestThread(sub.id, author_id);
			const restricted = await createTestThread(sub.id, author_id);
			await thread_repository.setAllowedCharacters(restricted.id, [author_id]);

			// Privileged users bypass thread visibility restrictions
			const privileged_unread = await read_status_repository.getUnreadCountForSection(privileged_id, sub.id, true);
			expect(privileged_unread).toBe(2);
		});
	});

	describe('getUnreadCountForMacrosection', () => {
		it('should count unread messages across all subsections', async () => {
			const { macro, sub } = await createTestSections();
			const char_id = await createTestCharacter();

			// Create a second subsection
			const sub2 = await section_repository.create({
				type: BOARD_SECTION_TYPE.SUBSECTION,
				parent_id: macro.id,
				title: `Read Sub2 ${Date.now()}`
			});
			created_section_ids.push(sub2!.id);

			await createTestThread(sub.id, char_id); // 1 message in sub1
			await createTestThread(sub2!.id, char_id); // 1 message in sub2

			const unread = await read_status_repository.getUnreadCountForMacrosection(char_id, macro.id);
			expect(unread).toBe(2);
		});

		it('should exclude restricted threads the character cannot view', async () => {
			const { macro, sub } = await createTestSections();
			const author_id = await createTestCharacter();
			const viewer_id = await createTestCharacter();

			await createTestThread(sub.id, author_id); // public, counts
			const restricted = await createTestThread(sub.id, author_id);
			await thread_repository.setAllowedCharacters(restricted.id, [author_id]);

			const viewer_unread = await read_status_repository.getUnreadCountForMacrosection(viewer_id, macro.id);
			expect(viewer_unread).toBe(1);

			const author_unread = await read_status_repository.getUnreadCountForMacrosection(author_id, macro.id);
			expect(author_unread).toBe(2);
		});

		it('should return 0 for macrosection with no subsections', async () => {
			const macro = await section_repository.create({
				type: BOARD_SECTION_TYPE.MACROSECTION,
				parent_id: null,
				title: `Empty Macro ${Date.now()}`
			});
			created_section_ids.push(macro!.id);
			const char_id = await createTestCharacter();

			const unread = await read_status_repository.getUnreadCountForMacrosection(char_id, macro!.id);
			expect(unread).toBe(0);
		});
	});

	describe('getTotalUnreadCount', () => {
		it('should count all unread messages across the entire board', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();

			await createTestThread(sub.id, char_id); // 1 message
			await createTestThread(sub.id, char_id); // 1 message

			const total = await read_status_repository.getTotalUnreadCount(char_id);
			// At least 2 (could be more if other tests left data, but we clean up)
			expect(total).toBeGreaterThanOrEqual(2);
		});

		it('should decrease after marking messages as read', async () => {
			const { sub } = await createTestSections();
			const char_id = await createTestCharacter();

			const thread = await createTestThread(sub.id, char_id);
			await addReply(thread.id, char_id);

			const before = await read_status_repository.getTotalUnreadCount(char_id);
			await read_status_repository.markThreadRead(char_id, thread.id);
			const after = await read_status_repository.getTotalUnreadCount(char_id);

			expect(after).toBeLessThan(before);
		});
	});
});
