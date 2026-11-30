import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { BoardThreadRepository } from '$lib/database/repositories/board_thread_repository';
import { BoardSectionRepository } from '$lib/database/repositories/board_section_repository';
import { CharacterRepository } from '$lib/database/repositories/character_repository';
import { BOARD_SECTION_TYPE, BOARD_THREAD_STATUS } from '$lib/types/board';

describe('BoardThreadRepository', () => {
	let thread_repository: BoardThreadRepository;
	let section_repository: BoardSectionRepository;
	let character_repository: CharacterRepository;
	let created_section_ids: number[] = [];
	let created_thread_ids: number[] = [];
	let created_character_ids: number[] = [];

	beforeEach(() => {
		thread_repository = new BoardThreadRepository();
		section_repository = new BoardSectionRepository();
		character_repository = new CharacterRepository();
		created_section_ids = [];
		created_thread_ids = [];
		created_character_ids = [];
	});

	afterEach(async () => {
		// Cleanup threads first (they depend on sections)
		for (const id of created_thread_ids) {
			try {
				await thread_repository.hardDelete(id);
			} catch {
				// Already deleted
			}
		}

		// Cleanup sections (cascade deletes remaining threads)
		for (const id of created_section_ids) {
			try {
				await section_repository.delete(id);
			} catch {
				// Already deleted
			}
		}

		// Cleanup characters
		for (const id of created_character_ids) {
			try {
				await character_repository.deleteCharacter(id);
			} catch {
				// Already deleted
			}
		}
	});

	/** Helper to create a test macrosection + subsection */
	const createTestSection = async () => {
		const macro = await section_repository.create({
			type: BOARD_SECTION_TYPE.MACROSECTION,
			parent_id: null,
			title: `Test Macro ${Date.now()}`
		});
		created_section_ids.push(macro!.id);

		const sub = await section_repository.create({
			type: BOARD_SECTION_TYPE.SUBSECTION,
			parent_id: macro!.id,
			title: `Test Sub ${Date.now()}`
		});
		created_section_ids.push(sub!.id);

		return { macro: macro!, sub: sub! };
	};

	/** Helper to create a test character */
	const createTestCharacter = async (name?: string) => {
		const id = await character_repository.createCharacter({
			email: `board-thread-test-${Date.now()}-${Math.random().toString(36).slice(2)}@test.com`,
			password: 'testpassword123',
			name: name ?? `ThreadTestChar-${Date.now()}`
		});
		created_character_ids.push(id);
		return id;
	};

	/** Helper to create a test thread */
	const createTestThread = async (section_id: number, author_id: number, title?: string, is_pinned?: boolean) => {
		const thread = await thread_repository.create({
			section_id,
			author_character_id: author_id,
			title: title ?? `Test Thread ${Date.now()}`,
			message_html: '<p>First message content</p>',
			is_pinned
		});
		if (thread) {
			created_thread_ids.push(thread.id);
		}
		return thread;
	};

	// ===== CREATE =====

	describe('create', () => {
		it('should create a thread with its first message', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();

			const thread = await createTestThread(sub.id, author_id);

			expect(thread).not.toBeNull();
			expect(thread!.section_id).toBe(sub.id);
			expect(thread!.author_character_id).toBe(author_id);
			expect(thread!.status).toBe(BOARD_THREAD_STATUS.ACTIVE);
			expect(thread!.is_pinned).toBe(false);
			expect(thread!.pin_order).toBeNull();
		});

		it('should create a pinned thread with pin_order', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();

			const thread = await createTestThread(sub.id, author_id, 'Pinned Thread', true);

			expect(thread).not.toBeNull();
			expect(thread!.is_pinned).toBe(true);
			expect(thread!.pin_order).toBe(0);
		});

		it('should auto-increment pin_order for multiple pinned threads', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();

			const pinned1 = await createTestThread(sub.id, author_id, 'Pinned 1', true);
			const pinned2 = await createTestThread(sub.id, author_id, 'Pinned 2', true);

			expect(pinned1!.pin_order).toBe(0);
			expect(pinned2!.pin_order).toBe(1);
		});
	});

	// ===== FIND BY ID =====

	describe('findById', () => {
		it('should return a thread by id', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const created = await createTestThread(sub.id, author_id);

			const found = await thread_repository.findById(created!.id);

			expect(found).not.toBeNull();
			expect(found!.id).toBe(created!.id);
			expect(found!.title).toBe(created!.title);
		});

		it('should return null for nonexistent id', async () => {
			const found = await thread_repository.findById(999999);
			expect(found).toBeNull();
		});
	});

	// ===== FIND BY SECTION =====

	describe('findBySection', () => {
		it('should return threads paginated', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();

			for (let i = 0; i < 3; i++) {
				await createTestThread(sub.id, author_id, `Thread ${i}`);
			}

			const { threads, total_count } = await thread_repository.findBySection(sub.id, {
				page: 1,
				per_page: 2
			});

			expect(threads.length).toBe(2);
			expect(total_count).toBe(3);
		});

		it('should return second page correctly', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();

			for (let i = 0; i < 3; i++) {
				await createTestThread(sub.id, author_id, `Thread ${i}`);
			}

			const { threads, total_count } = await thread_repository.findBySection(sub.id, {
				page: 2,
				per_page: 2
			});

			expect(threads.length).toBe(1);
			expect(total_count).toBe(3);
		});

		it('should show pinned threads first', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();

			const normal = await createTestThread(sub.id, author_id, 'Normal Thread');
			const pinned = await createTestThread(sub.id, author_id, 'Pinned Thread', true);

			const { threads } = await thread_repository.findBySection(sub.id, {
				page: 1,
				per_page: 10
			});

			expect(threads[0].id).toBe(pinned!.id);
			expect(threads[1].id).toBe(normal!.id);
		});

		it('should filter pinned only', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();

			await createTestThread(sub.id, author_id, 'Normal');
			await createTestThread(sub.id, author_id, 'Pinned', true);

			const { threads, total_count } = await thread_repository.findBySection(sub.id, {
				page: 1,
				per_page: 10,
				pinned_only: true
			});

			expect(total_count).toBe(1);
			expect(threads[0].is_pinned).toBe(true);
		});

		it('should search by thread title', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();

			await createTestThread(sub.id, author_id, 'Alpha Topic');
			await createTestThread(sub.id, author_id, 'Beta Discussion');

			const { threads, total_count } = await thread_repository.findBySection(sub.id, {
				page: 1,
				per_page: 10,
				search: 'Alpha'
			});

			expect(total_count).toBe(1);
			expect(threads[0].title).toBe('Alpha Topic');
		});

		it('should exclude soft-deleted threads', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();

			const thread = await createTestThread(sub.id, author_id);
			await thread_repository.softDelete(thread!.id);

			const { threads, total_count } = await thread_repository.findBySection(sub.id, {
				page: 1,
				per_page: 10
			});

			expect(total_count).toBe(0);
			expect(threads.length).toBe(0);
		});
	});

	// ===== UPDATE =====

	describe('update', () => {
		it('should update thread title', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, author_id);

			const updated = await thread_repository.update(thread!.id, { title: 'New Title' });

			expect(updated).not.toBeNull();
			expect(updated!.title).toBe('New Title');
		});

		it('should update is_pinned and pin_order', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, author_id);

			const updated = await thread_repository.update(thread!.id, {
				is_pinned: true,
				pin_order: 0
			});

			expect(updated!.is_pinned).toBe(true);
			expect(updated!.pin_order).toBe(0);
		});
	});

	// ===== SOFT DELETE =====

	describe('softDelete', () => {
		it('should set status to deleted', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, author_id);

			await thread_repository.softDelete(thread!.id);

			const found = await thread_repository.findById(thread!.id);
			expect(found).not.toBeNull();
			expect(found!.status).toBe(BOARD_THREAD_STATUS.DELETED);
		});
	});

	// ===== PINNED ORDER =====

	describe('updatePinnedOrder', () => {
		it('should reorder pinned threads', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();

			const p1 = await createTestThread(sub.id, author_id, 'P1', true);
			const p2 = await createTestThread(sub.id, author_id, 'P2', true);
			const p3 = await createTestThread(sub.id, author_id, 'P3', true);

			// Reverse order
			await thread_repository.updatePinnedOrder(sub.id, [p3!.id, p2!.id, p1!.id]);

			const r1 = await thread_repository.findById(p1!.id);
			const r2 = await thread_repository.findById(p2!.id);
			const r3 = await thread_repository.findById(p3!.id);

			expect(r3!.pin_order).toBe(0);
			expect(r2!.pin_order).toBe(1);
			expect(r1!.pin_order).toBe(2);
		});
	});

	// ===== ALLOWED CHARACTERS =====

	describe('setAllowedCharacters / getAllowedCharacters', () => {
		it('should set and get allowed characters for a thread', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const char1 = await createTestCharacter('AllowedA');
			const char2 = await createTestCharacter('AllowedB');
			const thread = await createTestThread(sub.id, author_id);

			await thread_repository.setAllowedCharacters(thread!.id, [char1, char2]);
			const allowed = await thread_repository.getAllowedCharacters(thread!.id);

			expect(allowed.length).toBe(2);
			expect(allowed).toContain(char1);
			expect(allowed).toContain(char2);
		});

		it('should return empty array when no restrictions set', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const thread = await createTestThread(sub.id, author_id);

			const allowed = await thread_repository.getAllowedCharacters(thread!.id);
			expect(allowed).toEqual([]);
		});

		it('should replace existing allowed characters', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();
			const char1 = await createTestCharacter('ReplA');
			const char2 = await createTestCharacter('ReplB');
			const thread = await createTestThread(sub.id, author_id);

			await thread_repository.setAllowedCharacters(thread!.id, [char1]);
			await thread_repository.setAllowedCharacters(thread!.id, [char2]);

			const allowed = await thread_repository.getAllowedCharacters(thread!.id);
			expect(allowed.length).toBe(1);
			expect(allowed).toContain(char2);
			expect(allowed).not.toContain(char1);
		});
	});

	// ===== COUNT =====

	describe('countBySection', () => {
		it('should count active threads in a section', async () => {
			const { sub } = await createTestSection();
			const author_id = await createTestCharacter();

			await createTestThread(sub.id, author_id, 'Active 1');
			await createTestThread(sub.id, author_id, 'Active 2');
			const deleted = await createTestThread(sub.id, author_id, 'To Delete');
			await thread_repository.softDelete(deleted!.id);

			const count = await thread_repository.countBySection(sub.id);
			expect(count).toBe(2);
		});
	});
});
