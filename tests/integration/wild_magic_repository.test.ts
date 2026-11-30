import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { WildMagicRepository } from '$lib/database/repositories/wild_magic_repository';
import type { WildMagicEffectInput } from '$lib/types/wild_magic';

describe('WildMagicRepository', () => {
	let repository: WildMagicRepository;

	beforeEach(async () => {
		repository = new WildMagicRepository();
		// Ensure a clean state before each test
		await repository.replaceAll([]);
	});

	afterEach(async () => {
		// Cleanup: remove all wild magic effects after each test
		await repository.replaceAll([]);
	});

	describe('getAll', () => {
		it('should return empty array when no effects exist', async () => {
			const effects = await repository.getAll();

			expect(effects).toEqual([]);
		});

		it('should return all effects ordered by roll_number', async () => {
			const input: WildMagicEffectInput[] = [
				{ roll_number: 50, description: 'Effect fifty' },
				{ roll_number: 10, description: 'Effect ten' },
				{ roll_number: 99, description: 'Effect ninety-nine' }
			];

			await repository.replaceAll(input);
			const effects = await repository.getAll();

			expect(effects).toHaveLength(3);
			expect(effects[0].roll_number).toBe(10);
			expect(effects[1].roll_number).toBe(50);
			expect(effects[2].roll_number).toBe(99);
		});

		it('should return effects with all expected fields', async () => {
			await repository.replaceAll([{ roll_number: 1, description: 'Test effect' }]);
			const effects = await repository.getAll();

			expect(effects).toHaveLength(1);
			const effect = effects[0];
			expect(effect.id).toBeTypeOf('number');
			expect(effect.roll_number).toBe(1);
			expect(effect.description).toBe('Test effect');
			expect(effect.created_at).toBeInstanceOf(Date);
			expect(effect.updated_at).toBeInstanceOf(Date);
		});
	});

	describe('getByRollNumber', () => {
		it('should return null when no effect exists for the roll number', async () => {
			const effect = await repository.getByRollNumber(42);

			expect(effect).toBeNull();
		});

		it('should return the correct effect for a given roll number', async () => {
			const input: WildMagicEffectInput[] = [
				{ roll_number: 1, description: 'First effect' },
				{ roll_number: 42, description: 'The answer' },
				{ roll_number: 100, description: 'Last effect' }
			];

			await repository.replaceAll(input);
			const effect = await repository.getByRollNumber(42);

			expect(effect).not.toBeNull();
			expect(effect!.roll_number).toBe(42);
			expect(effect!.description).toBe('The answer');
		});

		it('should return null for a roll number that does not exist among existing effects', async () => {
			await repository.replaceAll([{ roll_number: 1, description: 'Only one' }]);
			const effect = await repository.getByRollNumber(2);

			expect(effect).toBeNull();
		});
	});

	describe('replaceAll', () => {
		it('should replace all existing effects with new ones', async () => {
			// Insert initial effects
			await repository.replaceAll([
				{ roll_number: 1, description: 'Old effect 1' },
				{ roll_number: 2, description: 'Old effect 2' }
			]);

			// Replace with new effects
			await repository.replaceAll([
				{ roll_number: 10, description: 'New effect 10' },
				{ roll_number: 20, description: 'New effect 20' },
				{ roll_number: 30, description: 'New effect 30' }
			]);

			const effects = await repository.getAll();
			expect(effects).toHaveLength(3);
			expect(effects[0].roll_number).toBe(10);
			expect(effects[0].description).toBe('New effect 10');
			expect(effects[1].roll_number).toBe(20);
			expect(effects[2].roll_number).toBe(30);
		});

		it('should delete all effects when called with empty array', async () => {
			await repository.replaceAll([
				{ roll_number: 1, description: 'To be deleted' }
			]);

			await repository.replaceAll([]);
			const effects = await repository.getAll();

			expect(effects).toHaveLength(0);
		});

		it('should handle inserting the full range of 100 effects', async () => {
			const input: WildMagicEffectInput[] = [];
			for (let i = 1; i <= 100; i++) {
				input.push({ roll_number: i, description: `Effect ${i}` });
			}

			await repository.replaceAll(input);
			const effects = await repository.getAll();

			expect(effects).toHaveLength(100);
			expect(effects[0].roll_number).toBe(1);
			expect(effects[99].roll_number).toBe(100);
		});

		it('should set created_at and updated_at to the same value on insert', async () => {
			await repository.replaceAll([{ roll_number: 1, description: 'Timestamped' }]);
			const effects = await repository.getAll();

			expect(effects[0].created_at.getTime()).toBe(effects[0].updated_at.getTime());
		});

		it('should reject duplicate roll numbers', async () => {
			await expect(
				repository.replaceAll([
					{ roll_number: 1, description: 'First' },
					{ roll_number: 1, description: 'Duplicate' }
				])
			).rejects.toThrow();
		});
	});
});
