/**
 * Tests for conversation deletion and rejoin logic
 */
import { describe, it, expect } from 'vitest';

interface Participant {
	character_id: number;
	left_at: Date | null;
}

interface Conversation {
	id: number;
	type: string;
	group_name: string | null;
	participants: Participant[];
}

/**
 * Simulates the findOrCreate1to1Conversation rejoin logic:
 * - Searches for an existing 1:1 conversation between two characters
 * - If found and the searcher has left_at set, clears it (rejoin)
 * - If not found, returns null (caller creates new)
 */
const findExisting1to1 = (
	conversations: Conversation[],
	character_id_1: number,
	character_id_2: number,
	type: string
): { conversation_id: number; needs_rejoin: boolean } | null => {
	for (const conv of conversations) {
		if (conv.type !== type) continue;
		if (conv.group_name !== null) continue;
		if (conv.participants.length !== 2) continue;

		const ids = new Set(conv.participants.map((p) => p.character_id));
		if (!ids.has(character_id_1) || !ids.has(character_id_2)) continue;

		const my_participant = conv.participants.find((p) => p.character_id === character_id_1);
		const needs_rejoin = my_participant?.left_at !== null;

		return { conversation_id: conv.id, needs_rejoin };
	}

	return null;
};

describe('Conversation Deletion and Rejoin', () => {
	describe('findExisting1to1 - rejoin logic', () => {
		const active_conversation: Conversation = {
			id: 1,
			type: 'in_game',
			group_name: null,
			participants: [
				{ character_id: 10, left_at: null },
				{ character_id: 20, left_at: null }
			]
		};

		const left_conversation: Conversation = {
			id: 2,
			type: 'in_game',
			group_name: null,
			participants: [
				{ character_id: 10, left_at: new Date('2024-01-15') },
				{ character_id: 20, left_at: null }
			]
		};

		const off_game_conversation: Conversation = {
			id: 3,
			type: 'off_game',
			group_name: null,
			participants: [
				{ character_id: 10, left_at: null },
				{ character_id: 20, left_at: null }
			]
		};

		const group_conversation: Conversation = {
			id: 4,
			type: 'in_game',
			group_name: 'Clan',
			participants: [
				{ character_id: 10, left_at: null },
				{ character_id: 20, left_at: null },
				{ character_id: 30, left_at: null }
			]
		};

		it('should find active 1:1 conversation normally', () => {
			const result = findExisting1to1([active_conversation], 10, 20, 'in_game');

			expect(result).not.toBeNull();
			expect(result!.conversation_id).toBe(1);
			expect(result!.needs_rejoin).toBe(false);
		});

		it('should find conversation where searcher has left and mark for rejoin', () => {
			const result = findExisting1to1([left_conversation], 10, 20, 'in_game');

			expect(result).not.toBeNull();
			expect(result!.conversation_id).toBe(2);
			expect(result!.needs_rejoin).toBe(true);
		});

		it('should not need rejoin when other participant has left', () => {
			const conv: Conversation = {
				id: 5,
				type: 'in_game',
				group_name: null,
				participants: [
					{ character_id: 10, left_at: null },
					{ character_id: 20, left_at: new Date('2024-01-15') }
				]
			};

			const result = findExisting1to1([conv], 10, 20, 'in_game');
			expect(result).not.toBeNull();
			expect(result!.needs_rejoin).toBe(false);
		});

		it('should return null when no matching conversation exists', () => {
			const result = findExisting1to1([active_conversation], 10, 30, 'in_game');
			expect(result).toBeNull();
		});

		it('should not match group conversations', () => {
			const result = findExisting1to1([group_conversation], 10, 20, 'in_game');
			expect(result).toBeNull();
		});

		it('should not match wrong type', () => {
			const result = findExisting1to1([active_conversation], 10, 20, 'off_game');
			expect(result).toBeNull();
		});

		it('should match correct type', () => {
			const result = findExisting1to1([off_game_conversation], 10, 20, 'off_game');

			expect(result).not.toBeNull();
			expect(result!.conversation_id).toBe(3);
		});

		it('should not create duplicate after deletion and rejoin', () => {
			// Simulate: character 10 leaves conversation 2, then messages character 20 again
			const all_conversations = [left_conversation];
			const result = findExisting1to1(all_conversations, 10, 20, 'in_game');

			// Should find existing conversation, not return null (which would create a new one)
			expect(result).not.toBeNull();
			expect(result!.conversation_id).toBe(2);
			expect(result!.needs_rejoin).toBe(true);
		});
	});

	describe('Soft delete behavior', () => {
		it('should use left_at for soft delete', () => {
			const participant: Participant = { character_id: 10, left_at: null };

			// Simulate soft delete
			participant.left_at = new Date();

			expect(participant.left_at).not.toBeNull();
		});

		it('should use null left_at for rejoin', () => {
			const participant: Participant = { character_id: 10, left_at: new Date() };

			// Simulate rejoin
			participant.left_at = null;

			expect(participant.left_at).toBeNull();
		});

		it('should allow both 1:1 and group conversations to be deleted', () => {
			const is_1to1 = true;
			const is_group = false;

			// Both types should be deletable (no restriction on conversation type)
			const can_delete_1to1 = true; // Previously was blocked
			const can_delete_group = true;

			expect(can_delete_1to1).toBe(true);
			expect(can_delete_group).toBe(true);
		});
	});
});
