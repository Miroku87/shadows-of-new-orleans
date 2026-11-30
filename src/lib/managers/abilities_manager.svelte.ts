import type { Ability, AbilitiesFilter, CreateAbilityPayload, UpdateAbilityPayload, AbilityUsageInfo } from '$lib/types/ability';
import { characterAbilitiesToArray } from '$lib/utils/abilities';
import { toastsManager } from '$lib/managers/toasts_manager.svelte';

type AbilitiesView = 'list' | 'create' | 'edit';

/**
 * Singleton manager for the abilities admin interface
 */
class AbilitiesManager {
	private static instance: AbilitiesManager;

	abilities: Ability[] = $state([]);
	selected_ability: Ability | null = $state(null);
	is_loading: boolean = $state(false);
	current_view: AbilitiesView = $state('list');
	filter: AbilitiesFilter = $state({});

	private constructor() {}

	static getInstance = (): AbilitiesManager => {
		if (!AbilitiesManager.instance) {
			AbilitiesManager.instance = new AbilitiesManager();
		}
		return AbilitiesManager.instance;
	};

	/** Fetch all abilities including inactive (admin view) */
	fetchAbilities = async (): Promise<void> => {
		this.is_loading = true;
		try {
			const params = new URLSearchParams();
			params.set('include_inactive', 'true');
			if (this.filter.type) params.set('type', this.filter.type);
			if (this.filter.use_type) params.set('use_type', this.filter.use_type);
			if (this.filter.search) params.set('search', this.filter.search);

			const response = await fetch(`/api/abilities?${params.toString()}`);
			if (!response.ok) {
				throw new Error('Errore nel caricamento delle abilita');
			}
			const data = await response.json();
			// API returns AbilitiesByType, flatten to array
			this.abilities = characterAbilitiesToArray(data);
		} catch (err) {
			toastsManager.showToast((err as Error).message, 'error');
		} finally {
			this.is_loading = false;
		}
	};

	/** Create a new ability */
	createAbility = async (payload: CreateAbilityPayload): Promise<boolean> => {
		this.is_loading = true;
		try {
			const response = await fetch('/api/abilities', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});

			if (!response.ok) {
				const error_data = await response.json();
				throw new Error(error_data.message || 'Errore nella creazione dell\'abilita');
			}

			toastsManager.showToast('Abilita creata con successo', 'success');
			await this.fetchAbilities();
			this.current_view = 'list';
			return true;
		} catch (err) {
			toastsManager.showToast((err as Error).message, 'error');
			return false;
		} finally {
			this.is_loading = false;
		}
	};

	/** Update an existing ability */
	updateAbility = async (id: number, payload: UpdateAbilityPayload): Promise<boolean> => {
		this.is_loading = true;
		try {
			const response = await fetch(`/api/abilities/${id}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});

			if (!response.ok) {
				const error_data = await response.json();
				throw new Error(error_data.message || 'Errore nell\'aggiornamento dell\'abilita');
			}

			toastsManager.showToast('Abilita aggiornata con successo', 'success');
			await this.fetchAbilities();
			this.current_view = 'list';
			this.selected_ability = null;
			return true;
		} catch (err) {
			toastsManager.showToast((err as Error).message, 'error');
			return false;
		} finally {
			this.is_loading = false;
		}
	};

	/** Toggle active/inactive status */
	toggleActive = async (id: number, is_active: boolean): Promise<boolean> => {
		try {
			const response = await fetch(`/api/abilities/${id}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ is_active })
			});

			if (!response.ok) {
				const error_data = await response.json();
				throw new Error(error_data.message || 'Errore nel cambio di stato');
			}

			const label = is_active ? 'attivata' : 'disattivata';
			toastsManager.showToast(`Abilita ${label} con successo`, 'success');
			await this.fetchAbilities();
			return true;
		} catch (err) {
			toastsManager.showToast((err as Error).message, 'error');
			return false;
		}
	};

	/** Get usage info for an ability (before deactivation) */
	getUsageInfo = async (id: number): Promise<AbilityUsageInfo | null> => {
		try {
			const response = await fetch(`/api/abilities/${id}/usage`);
			if (!response.ok) {
				throw new Error('Errore nel recupero delle informazioni di utilizzo');
			}
			return await response.json();
		} catch (err) {
			toastsManager.showToast((err as Error).message, 'error');
			return null;
		}
	};

	/** Select an ability for viewing/editing */
	selectAbility = (ability: Ability | null): void => {
		this.selected_ability = ability;
	};

	/** Navigate to list view */
	showList = (): void => {
		this.current_view = 'list';
		this.selected_ability = null;
	};

	/** Navigate to create view */
	showCreate = (): void => {
		this.current_view = 'create';
		this.selected_ability = null;
	};

	/** Navigate to edit view for a specific ability */
	showEdit = (ability: Ability): void => {
		this.selected_ability = ability;
		this.current_view = 'edit';
	};

	/** Update the filter and refresh */
	setFilter = (new_filter: AbilitiesFilter): void => {
		this.filter = new_filter;
	};

	/** Reset state when modal closes */
	reset = (): void => {
		this.current_view = 'list';
		this.selected_ability = null;
		this.filter = {};
		this.abilities = [];
	};
}

export const abilitiesManager = AbilitiesManager.getInstance();
