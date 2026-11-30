import { ROLE_ADMIN } from '$lib/types/character';

/** Check if user can manage abilities (create, edit, deactivate) */
export const canManageAbilities = (user: { role: string }): boolean => {
	return user.role === ROLE_ADMIN;
};
