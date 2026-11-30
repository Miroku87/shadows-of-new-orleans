import { describe, it, expect } from 'vitest';
import { ROLE_MASTER, ROLE_ADMIN, ROLE_PLAYER } from '$lib/types/character';

/**
 * Replicates the race change detection logic from
 * src/routes/api/characters/[id]/+server.ts (lines 172-178)
 *
 * Returns an error message if the update should be rejected, or null if allowed.
 */
const validateRaceChangePermission = (
	user_role: string,
	payload_race: string | undefined,
	payload_sub_race: string | undefined | null,
	current_race: string | null,
	current_sub_race: string | null,
): string | null => {
	const is_race_changed = payload_race !== undefined && payload_race !== current_race;
	const is_sub_race_changed = payload_sub_race !== undefined && payload_sub_race !== current_sub_race;

	if (user_role === ROLE_MASTER && (is_race_changed || is_sub_race_changed)) {
		return 'Solo gli admin possono modificare razza e sottorazza dei personaggi';
	}

	return null;
};

describe('Character update race permission check', () => {
	const CURRENT_RACE = 'vampiro';
	const CURRENT_SUB_RACE = 'incubo';

	describe('master role', () => {
		it('should allow when race is not in the payload', () => {
			const result = validateRaceChangePermission(ROLE_MASTER, undefined, undefined, CURRENT_RACE, CURRENT_SUB_RACE);
			expect(result).toBeNull();
		});

		it('should allow when race is the same as current', () => {
			const result = validateRaceChangePermission(ROLE_MASTER, CURRENT_RACE, CURRENT_SUB_RACE, CURRENT_RACE, CURRENT_SUB_RACE);
			expect(result).toBeNull();
		});

		it('should allow when only race is sent and it matches current', () => {
			const result = validateRaceChangePermission(ROLE_MASTER, CURRENT_RACE, undefined, CURRENT_RACE, CURRENT_SUB_RACE);
			expect(result).toBeNull();
		});

		it('should reject when race is changed', () => {
			const result = validateRaceChangePermission(ROLE_MASTER, 'umano', undefined, CURRENT_RACE, CURRENT_SUB_RACE);
			expect(result).not.toBeNull();
			expect(result).toContain('admin');
		});

		it('should reject when sub_race is changed', () => {
			const result = validateRaceChangePermission(ROLE_MASTER, undefined, 'succube', CURRENT_RACE, CURRENT_SUB_RACE);
			expect(result).not.toBeNull();
		});

		it('should reject when both race and sub_race are changed', () => {
			const result = validateRaceChangePermission(ROLE_MASTER, 'shifter', 'lupo', CURRENT_RACE, CURRENT_SUB_RACE);
			expect(result).not.toBeNull();
		});

		it('should allow when sub_race is null and current is null', () => {
			const result = validateRaceChangePermission(ROLE_MASTER, CURRENT_RACE, null, CURRENT_RACE, null);
			expect(result).toBeNull();
		});
	});

	describe('admin role', () => {
		it('should always allow race changes for admin', () => {
			const result = validateRaceChangePermission(ROLE_ADMIN, 'umano', 'succube', CURRENT_RACE, CURRENT_SUB_RACE);
			expect(result).toBeNull();
		});
	});

	describe('player role', () => {
		it('should not be blocked by this check (player has separate checks)', () => {
			const result = validateRaceChangePermission(ROLE_PLAYER, 'umano', undefined, CURRENT_RACE, CURRENT_SUB_RACE);
			expect(result).toBeNull();
		});
	});
});
