import { describe, it, expect } from 'vitest';
import { parseSpecialStrings, countItemUsages, getUniqueAbilityIds } from '$lib/server/chat/special_string_parser';

describe('Special String Parser', () => {
	describe('parseSpecialStrings', () => {
		describe('dialogue parsing', () => {
			it('should parse single dialogue', () => {
				const message = 'He said <Hello World>';
				const result = parseSpecialStrings(message);

				const dialogues = result.filter(m => m.type === 'dialogue');
				expect(dialogues.length).toBe(1);
				expect(dialogues[0].content).toBe('Hello World');
				expect(dialogues[0].raw).toBe('<Hello World>');
			});

			it('should parse multiple dialogues', () => {
				const message = '<First> something <Second> more';
				const result = parseSpecialStrings(message);

				const dialogues = result.filter(m => m.type === 'dialogue');
				expect(dialogues.length).toBe(2);
				expect(dialogues[0].content).toBe('First');
				expect(dialogues[1].content).toBe('Second');
			});

			it('should not match empty dialogue', () => {
				const message = 'Empty: <>';
				const result = parseSpecialStrings(message);

				const dialogues = result.filter(m => m.type === 'dialogue');
				// Empty dialogues are not matched (regex requires at least one character)
				expect(dialogues.length).toBe(0);
			});
		});

		describe('ability parsing', () => {
			it('should parse single ability', () => {
				const message = 'Using [Strength] here';
				const result = parseSpecialStrings(message);

				const abilities = result.filter(m => m.type === 'ability');
				expect(abilities.length).toBe(1);
				expect(abilities[0].content).toBe('Strength');
				expect(abilities[0].raw).toBe('[Strength]');
			});

			it('should parse multiple abilities', () => {
				const message = '[Strength] and [Dexterity] combined';
				const result = parseSpecialStrings(message);

				const abilities = result.filter(m => m.type === 'ability');
				expect(abilities.length).toBe(2);
				expect(abilities[0].content).toBe('Strength');
				expect(abilities[1].content).toBe('Dexterity');
			});

			it('should trim ability content', () => {
				const message = '[  Strength  ]';
				const result = parseSpecialStrings(message);

				const abilities = result.filter(m => m.type === 'ability');
				expect(abilities[0].content).toBe('Strength');
			});

			it('should parse ability name without skill override annotation', () => {
				const message = 'Using [Intimidire] on the enemy';
				const result = parseSpecialStrings(message);

				const abilities = result.filter(m => m.type === 'ability');
				expect(abilities.length).toBe(1);
				expect(abilities[0].content).toBe('Intimidire');
				expect(abilities[0].raw).toBe('[Intimidire]');
			});

			it('should not include skill override annotation in parsed content', () => {
				// The user types the ability name without the (SKILL) annotation
				// because that's only in the database, not in the message
				const message = 'Using [Persuasione] to convince them';
				const result = parseSpecialStrings(message);

				const abilities = result.filter(m => m.type === 'ability');
				expect(abilities.length).toBe(1);
				expect(abilities[0].content).toBe('Persuasione');
				// Should not contain (CAR) in the parsed content
				expect(abilities[0].content).not.toContain('(');
			});
		});

		describe('item parsing', () => {
			it('should parse single item', () => {
				const message = 'Using {Sword} to attack';
				const result = parseSpecialStrings(message);

				const items = result.filter(m => m.type === 'item');
				expect(items.length).toBe(1);
				expect(items[0].content).toBe('Sword');
				expect(items[0].raw).toBe('{Sword}');
			});

			it('should parse multiple items', () => {
				const message = '{Potion} and {Sword} ready';
				const result = parseSpecialStrings(message);

				const items = result.filter(m => m.type === 'item');
				expect(items.length).toBe(2);
				expect(items[0].content).toBe('Potion');
				expect(items[1].content).toBe('Sword');
			});
		});

		describe('mention parsing', () => {
			it('should parse single mention', () => {
				const message = 'Calling @John Smith@';
				const result = parseSpecialStrings(message);

				const mentions = result.filter(m => m.type === 'mention');
				expect(mentions.length).toBe(1);
				expect(mentions[0].content).toBe('John Smith');
				expect(mentions[0].raw).toBe('@John Smith@');
			});

			it('should parse multiple mentions', () => {
				const message = '@Alice@ and @Bob@ are here';
				const result = parseSpecialStrings(message);

				const mentions = result.filter(m => m.type === 'mention');
				expect(mentions.length).toBe(2);
				expect(mentions[0].content).toBe('Alice');
				expect(mentions[1].content).toBe('Bob');
			});
		});

		describe('free tag parsing', () => {
			it('should parse single free tag', () => {
				const message = 'Action «slowly»';
				const result = parseSpecialStrings(message);

				const free_tags = result.filter(m => m.type === 'free_tag');
				expect(free_tags.length).toBe(1);
				expect(free_tags[0].content).toBe('slowly');
				expect(free_tags[0].raw).toBe('«slowly»');
			});

			it('should parse multiple free tags', () => {
				const message = '«quietly» moves «quickly»';
				const result = parseSpecialStrings(message);

				const free_tags = result.filter(m => m.type === 'free_tag');
				expect(free_tags.length).toBe(2);
				expect(free_tags[0].content).toBe('quietly');
				expect(free_tags[1].content).toBe('quickly');
			});
		});

		describe('mixed special strings', () => {
			it('should parse all types together', () => {
				const message = '<Hello> [Strength] {Sword} @John@ «quickly»';
				const result = parseSpecialStrings(message);

				expect(result.length).toBe(5);
				expect(result.filter(m => m.type === 'dialogue').length).toBe(1);
				expect(result.filter(m => m.type === 'ability').length).toBe(1);
				expect(result.filter(m => m.type === 'item').length).toBe(1);
				expect(result.filter(m => m.type === 'mention').length).toBe(1);
				expect(result.filter(m => m.type === 'free_tag').length).toBe(1);
			});

			it('should maintain order of special strings', () => {
				const message = '[First] {Second} <Third>';
				const result = parseSpecialStrings(message);

				expect(result.length).toBe(3);
				expect(result[0].type).toBe('ability');
				expect(result[1].type).toBe('item');
				expect(result[2].type).toBe('dialogue');
			});
		});

		describe('edge cases', () => {
			it('should handle empty message', () => {
				const message = '';
				const result = parseSpecialStrings(message);

				expect(result.length).toBe(0);
			});

			it('should handle message with no special strings', () => {
				const message = 'Just plain text';
				const result = parseSpecialStrings(message);

				expect(result.length).toBe(0);
			});

			it('should not match incomplete patterns', () => {
				const message = '[Missing bracket {Missing brace <Missing angle';
				const result = parseSpecialStrings(message);

				expect(result.length).toBe(0);
			});

			it('should handle nested patterns (both captured)', () => {
				const message = '<Outside [Inside]>';
				const result = parseSpecialStrings(message);

				// Should capture both outer dialogue and inner ability
				expect(result.length).toBe(2);
				expect(result.some(m => m.type === 'dialogue')).toBe(true);
				expect(result.some(m => m.type === 'ability')).toBe(true);
			});
		});
	});

	describe('countItemUsages', () => {
		it('should count single item usage', () => {
			const validated_items = [
				{ type: 'item' as const, raw: '{Potion}', content: 'Potion', start_index: 0, end_index: 8, is_valid: true, item_id: 1 }
			];

			const usage_map = countItemUsages(validated_items);
			expect(usage_map.get(1)).toBe(1);
		});

		it('should count multiple usages of same item', () => {
			const validated_items = [
				{ type: 'item' as const, raw: '{Potion}', content: 'Potion', start_index: 0, end_index: 8, is_valid: true, item_id: 1 },
				{ type: 'item' as const, raw: '{Potion}', content: 'Potion', start_index: 10, end_index: 18, is_valid: true, item_id: 1 }
			];

			const usage_map = countItemUsages(validated_items);
			expect(usage_map.get(1)).toBe(2);
		});

		it('should count different items separately', () => {
			const validated_items = [
				{ type: 'item' as const, raw: '{Potion}', content: 'Potion', start_index: 0, end_index: 8, is_valid: true, item_id: 1 },
				{ type: 'item' as const, raw: '{Sword}', content: 'Sword', start_index: 10, end_index: 17, is_valid: true, item_id: 2 }
			];

			const usage_map = countItemUsages(validated_items);
			expect(usage_map.get(1)).toBe(1);
			expect(usage_map.get(2)).toBe(1);
		});

		it('should ignore invalid items', () => {
			const validated_items = [
				{ type: 'item' as const, raw: '{Invalid}', content: 'Invalid', start_index: 0, end_index: 9, is_valid: false }
			];

			const usage_map = countItemUsages(validated_items);
			expect(usage_map.size).toBe(0);
		});

		it('should handle empty array', () => {
			const usage_map = countItemUsages([]);
			expect(usage_map.size).toBe(0);
		});
	});

	describe('getUniqueAbilityIds', () => {
		it('should get unique ability IDs', () => {
			const validated_abilities = [
				{ type: 'ability' as const, raw: '[Strength]', content: 'Strength', start_index: 0, end_index: 10, is_valid: true, ability_id: 1 },
				{ type: 'ability' as const, raw: '[Dexterity]', content: 'Dexterity', start_index: 12, end_index: 23, is_valid: true, ability_id: 2 }
			];

			const ability_ids = getUniqueAbilityIds(validated_abilities);
			expect(ability_ids).toEqual([1, 2]);
		});

		it('should deduplicate repeated abilities', () => {
			const validated_abilities = [
				{ type: 'ability' as const, raw: '[Strength]', content: 'Strength', start_index: 0, end_index: 10, is_valid: true, ability_id: 1 },
				{ type: 'ability' as const, raw: '[Strength]', content: 'Strength', start_index: 12, end_index: 22, is_valid: true, ability_id: 1 }
			];

			const ability_ids = getUniqueAbilityIds(validated_abilities);
			expect(ability_ids).toEqual([1]);
		});

		it('should ignore invalid abilities', () => {
			const validated_abilities = [
				{ type: 'ability' as const, raw: '[Invalid]', content: 'Invalid', start_index: 0, end_index: 9, is_valid: false }
			];

			const ability_ids = getUniqueAbilityIds(validated_abilities);
			expect(ability_ids).toEqual([]);
		});

		it('should handle empty array', () => {
			const ability_ids = getUniqueAbilityIds([]);
			expect(ability_ids).toEqual([]);
		});
	});
});
