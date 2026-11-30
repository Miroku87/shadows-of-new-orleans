import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getVisibleRecipientIds } from '$lib/server/board/notification_recipients';
import { boardSSEStore } from '$lib/server/board/sse_store';
import type { BoardCharacterInfo } from '$lib/types/board';

// Mock the repository factory so getBoardCharacterInfoByIds returns controlled roles
const mockGetBoardCharacterInfoByIds = vi.fn<(ids: number[]) => Promise<BoardCharacterInfo[]>>();
vi.mock('$lib/database/repository_factory', () => ({
	getBoardSectionRepository: () => ({
		getBoardCharacterInfoByIds: (ids: number[]) => mockGetBoardCharacterInfoByIds(ids)
	})
}));

/** Build a BoardCharacterInfo with a given id and role */
const characterInfo = (id: number, role: 'admin' | 'player' | 'master'): BoardCharacterInfo => ({
	id,
	name: `Char ${id}`,
	profile_image: null,
	profile_thumbnail: null,
	role
});

/** Creates a mock WritableStreamDefaultWriter for testing */
const createMockWriter = () => {
	return {
		write: vi.fn().mockResolvedValue(undefined),
		close: vi.fn()
	} as unknown as WritableStreamDefaultWriter;
};

describe('getVisibleRecipientIds', () => {
	beforeEach(() => {
		boardSSEStore.clearAll();
		mockGetBoardCharacterInfoByIds.mockReset();
	});

	it('should exclude the author from recipients', async () => {
		boardSSEStore.addConnection(1, createMockWriter()); // author
		boardSSEStore.addConnection(2, createMockWriter());
		mockGetBoardCharacterInfoByIds.mockResolvedValue([characterInfo(2, 'player')]);

		const recipients = await getVisibleRecipientIds(1, {
			thread_allowed: [],
			section_allowed: [],
			macro_allowed: []
		});

		expect(recipients).toEqual([2]);
		expect(mockGetBoardCharacterInfoByIds).toHaveBeenCalledWith([2]);
	});

	it('should return empty array when only the author is connected', async () => {
		boardSSEStore.addConnection(1, createMockWriter());

		const recipients = await getVisibleRecipientIds(1, {
			thread_allowed: [],
			section_allowed: [],
			macro_allowed: []
		});

		expect(recipients).toEqual([]);
		expect(mockGetBoardCharacterInfoByIds).not.toHaveBeenCalled();
	});

	it('should exclude players not in a restricted thread allow list', async () => {
		boardSSEStore.addConnection(1, createMockWriter()); // author
		boardSSEStore.addConnection(2, createMockWriter()); // allowed
		boardSSEStore.addConnection(3, createMockWriter()); // not allowed
		mockGetBoardCharacterInfoByIds.mockResolvedValue([
			characterInfo(2, 'player'),
			characterInfo(3, 'player')
		]);

		const recipients = await getVisibleRecipientIds(1, {
			thread_allowed: [2],
			section_allowed: [],
			macro_allowed: []
		});

		expect(recipients).toEqual([2]);
	});

	it('should exclude players not allowed at the section level', async () => {
		boardSSEStore.addConnection(1, createMockWriter()); // author
		boardSSEStore.addConnection(2, createMockWriter()); // allowed in section
		boardSSEStore.addConnection(3, createMockWriter()); // not allowed in section
		mockGetBoardCharacterInfoByIds.mockResolvedValue([
			characterInfo(2, 'player'),
			characterInfo(3, 'player')
		]);

		const recipients = await getVisibleRecipientIds(1, {
			thread_allowed: [],
			section_allowed: [2],
			macro_allowed: []
		});

		expect(recipients).toEqual([2]);
	});

	it('should always include master and admin regardless of restrictions', async () => {
		boardSSEStore.addConnection(1, createMockWriter()); // author
		boardSSEStore.addConnection(2, createMockWriter()); // master
		boardSSEStore.addConnection(3, createMockWriter()); // admin
		boardSSEStore.addConnection(4, createMockWriter()); // player, not allowed
		mockGetBoardCharacterInfoByIds.mockResolvedValue([
			characterInfo(2, 'master'),
			characterInfo(3, 'admin'),
			characterInfo(4, 'player')
		]);

		const recipients = await getVisibleRecipientIds(1, {
			thread_allowed: [999],
			section_allowed: [],
			macro_allowed: []
		});

		expect(recipients).toEqual([2, 3]);
	});

	it('should ignore closed connections', async () => {
		boardSSEStore.addConnection(1, createMockWriter()); // author
		const closed_id = boardSSEStore.addConnection(2, createMockWriter());
		boardSSEStore.addConnection(3, createMockWriter());
		boardSSEStore.markConnectionAsClosed(closed_id);
		mockGetBoardCharacterInfoByIds.mockResolvedValue([characterInfo(3, 'player')]);

		const recipients = await getVisibleRecipientIds(1, {
			thread_allowed: [],
			section_allowed: [],
			macro_allowed: []
		});

		expect(recipients).toEqual([3]);
		expect(mockGetBoardCharacterInfoByIds).toHaveBeenCalledWith([3]);
	});
});
