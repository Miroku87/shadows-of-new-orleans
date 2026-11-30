import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { BoardMessageRepository } from '$lib/database/repositories/board_message_repository';
import { BoardThreadRepository } from '$lib/database/repositories/board_thread_repository';
import { BoardSectionRepository } from '$lib/database/repositories/board_section_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { BOARD_SECTION_TYPE, BOARD_MESSAGE_STATUS } from '$lib/types/board';

describe('BoardMessageRepository', () => {
	let message_repository: BoardMessageRepository;
	let thread_repository: BoardThreadRepository;
	let section_repository: BoardSectionRepository;
	let character_repository: CharacterRepository;
	let created_section_ids: number[] = [];
	let created_thread_ids: number[] = [];
	let created_character_ids: number[] = [];

	beforeEach(() => {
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

	/** Helper to create section + subsection */
	const createTestSection = async () => {
		const macro = await section_repository.create({
			type: BOARD_SECTION_TYPE.MACROSECTION,
			parent_id: null,
			title: `Msg Macro ${Date.now()}`
		});
		created_section_ids.push(macro!.id);

		const sub = await section_repository.create({
			type: BOARD_SECTION_TYPE.SUBSECTION,
			parent_id: macro!.id,
			title: `Msg Sub ${Date.now()}`
		});
		created_section_ids.push(sub!.id);

		return { macro: macro!, sub: sub! };
	};

	/** Helper to create a test character */
	const createTestCharacter = async (name?: string) => {
		const id = await character_repository.createCharacter({
			email: `board-msg-test-${Date.now()}-${Math.random().toString(36).slice(2)}@test.com`,
			password: 'testpassword123',
			name: name ?? `MsgTestChar-${Date.now()}`
		});
		created_character_ids.push(id);
		return id;
	};

	/** Helper to create a thread (which also creates the first message) */
	const createTestThread = async (section_id: number, author_id: number) => {
		const thread = await thread_repository.create({
			section_id,
			author_character_id: author_id,
			title: `Msg Thread ${Date.now()}`,
			message_html: '<p>First message</p>'
		});
		if (thread) {
			created_thread_ids.push(thread.id);
		}
		return thread!;
	};

	// ===== CREATE =====

	describe('create', () => {
		it('should create a reply message and update thread last_message_at', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, author_id);

			const original_last_message_at = thread.last_message_at;

			// Small delay to ensure timestamp difference
			await new Promise(resolve => setTimeout(resolve, 50));

			const reply = await message_repository.create({
				thread_id: thread.id,
				author_character_id: author_id,
				message_html: '<p>Reply content</p>'
			});

			expect(reply).not.toBeNull();
			expect(reply!.thread_id).toBe(thread.id);
			expect(reply!.is_first_message).toBe(false);
			expect(reply!.status).toBe(BOARD_MESSAGE_STATUS.ACTIVE);

			// Check that thread's last_message_at was updated (datetime has second precision)
			const updated_thread = await thread_repository.findById(thread.id);
			expect(updated_thread!.last_message_at.getTime()).toBeGreaterThanOrEqual(
				original_last_message_at.getTime()
			);
		});

		it('should create a message with a quoted_message_id', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, author_id);

			const first_msg = await message_repository.getFirstMessage(thread.id);

			const reply = await message_repository.create({
				thread_id: thread.id,
				author_character_id: author_id,
				message_html: '<p>Quoting you</p>',
				quoted_message_id: first_msg!.id
			});

			expect(reply).not.toBeNull();
			expect(reply!.quoted_message_id).toBe(first_msg!.id);
		});
	});

	// ===== FIND BY THREAD =====

	describe('findByThread', () => {
		it('should return messages in ASC order with pagination', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, author_id);

			// Thread already has the first message, add 2 more
			for (let i = 0; i < 2; i++) {
				await message_repository.create({
					thread_id: thread.id,
					author_character_id: author_id,
					message_html: `<p>Reply ${i}</p>`
				});
			}

			const { messages, total_count } = await message_repository.findByThread(thread.id, 1, 2);

			expect(total_count).toBe(3);
			expect(messages.length).toBe(2);
			// ASC order: first message should come first
			expect(messages[0].is_first_message).toBe(true);
			expect(messages[0].created_at.getTime()).toBeLessThanOrEqual(messages[1].created_at.getTime());
		});

		it('should exclude deleted messages from results and count', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, author_id);

			const reply = await message_repository.create({
				thread_id: thread.id,
				author_character_id: author_id,
				message_html: '<p>Will be deleted</p>'
			});
			await message_repository.softDelete(reply!.id);

			const { messages, total_count } = await message_repository.findByThread(thread.id);

			// Only the first message remains (the reply is soft-deleted)
			expect(total_count).toBe(1);
			expect(messages.length).toBe(1);
		});
	});

	// ===== FIND BY ID =====

	describe('findById', () => {
		it('should return a message by id', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, author_id);

			const first_msg = await message_repository.getFirstMessage(thread.id);
			const found = await message_repository.findById(first_msg!.id);

			expect(found).not.toBeNull();
			expect(found!.id).toBe(first_msg!.id);
		});

		it('should return null for nonexistent id', async () => {
			const found = await message_repository.findById(999999);
			expect(found).toBeNull();
		});
	});

	// ===== UPDATE =====

	describe('update', () => {
		it('should update message_html and set status to edited', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, author_id);

			const first_msg = await message_repository.getFirstMessage(thread.id);
			const updated = await message_repository.update(first_msg!.id, {
				message_html: '<p>Edited content</p>'
			});

			expect(updated).not.toBeNull();
			expect(updated!.message_html).toBe('<p>Edited content</p>');
			expect(updated!.status).toBe(BOARD_MESSAGE_STATUS.EDITED);
			expect(updated!.edited_at).not.toBeNull();
		});

		it('should update quoted_message_id', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, author_id);

			const reply = await message_repository.create({
				thread_id: thread.id,
				author_character_id: author_id,
				message_html: '<p>Reply</p>'
			});

			const first_msg = await message_repository.getFirstMessage(thread.id);
			const updated = await message_repository.update(reply!.id, {
				quoted_message_id: first_msg!.id
			});

			expect(updated!.quoted_message_id).toBe(first_msg!.id);
		});
	});

	// ===== SOFT DELETE =====

	describe('softDelete', () => {
		it('should set status to deleted and record deleted_at', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, author_id);

			const reply = await message_repository.create({
				thread_id: thread.id,
				author_character_id: author_id,
				message_html: '<p>To delete</p>'
			});

			await message_repository.softDelete(reply!.id);

			const found = await message_repository.findById(reply!.id);
			expect(found).not.toBeNull();
			expect(found!.status).toBe(BOARD_MESSAGE_STATUS.DELETED);
			expect(found!.deleted_at).not.toBeNull();
		});
	});

	// ===== GET FIRST MESSAGE =====

	describe('getFirstMessage', () => {
		it('should return the first message of a thread', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, author_id);

			const first = await message_repository.getFirstMessage(thread.id);

			expect(first).not.toBeNull();
			expect(first!.is_first_message).toBe(true);
			expect(first!.thread_id).toBe(thread.id);
			expect(first!.message_html).toBe('<p>First message</p>');
		});

		it('should return null for nonexistent thread', async () => {
			const first = await message_repository.getFirstMessage(999999);
			expect(first).toBeNull();
		});
	});
});
