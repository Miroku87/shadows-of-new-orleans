import { describe, it, expect } from 'vitest';
import { canManageAbilities } from '$lib/server/abilities/permissions';
import { ROLE_ADMIN, ROLE_MASTER, ROLE_PLAYER } from '$lib/types/character';

describe('canManageAbilities', () => {
	it('should allow admin role', () => {
		expect(canManageAbilities({ role: ROLE_ADMIN })).toBe(true);
	});

	it('should deny master role', () => {
		expect(canManageAbilities({ role: ROLE_MASTER })).toBe(false);
	});

	it('should deny player role', () => {
		expect(canManageAbilities({ role: ROLE_PLAYER })).toBe(false);
	});

	it('should deny empty role', () => {
		expect(canManageAbilities({ role: '' })).toBe(false);
	});

	it('should deny unknown role', () => {
		expect(canManageAbilities({ role: 'superuser' })).toBe(false);
	});
});
