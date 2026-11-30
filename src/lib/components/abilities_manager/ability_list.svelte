<script lang="ts">
    import { Badge, Button, Input, Spinner } from '@sveltestrap/sveltestrap';
    import { abilitiesManager } from '$lib/managers/abilities_manager.svelte';
    import { modalsManager } from '$lib/managers/modals_manager.svelte';
    import type { Ability, AbilityType, AbilityUseType, AbilityUsageInfo } from '$lib/types/ability';
    import { capitalize } from '$lib/utils/strings';

    let search_text = $state('');
    let filter_type = $state<AbilityType | ''>('');
    let filter_use_type = $state<AbilityUseType | ''>('');
    let search_timeout: ReturnType<typeof setTimeout> | null = null;

    let abilities = $derived(abilitiesManager.abilities);
    let is_loading = $derived(abilitiesManager.is_loading);

    /** Filtered abilities based on local search */
    let filtered_abilities = $derived.by(() => {
        let result = abilities;

        if (search_text.trim()) {
            const term = search_text.trim().toLowerCase();
            result = result.filter((a: Ability) => a.name.toLowerCase().includes(term));
        }

        if (filter_type) {
            result = result.filter((a: Ability) => a.type === filter_type);
        }

        if (filter_use_type) {
            result = result.filter((a: Ability) => a.use_type === filter_use_type);
        }

        return result;
    });

    /** Get the badge color for ability type */
    const getTypeBadgeColor = (type: AbilityType): string => {
        const COLORS: Record<AbilityType, string> = {
            race_at_birth: 'info',
            race: 'primary',
            common: 'success',
            flaw: 'warning'
        };
        return COLORS[type];
    };

    /** Get the Italian label for ability type */
    const getTypeLabel = (type: AbilityType): string => {
        const LABELS: Record<AbilityType, string> = {
            race_at_birth: 'Nascita',
            race: 'Razza',
            common: 'Comune',
            flaw: 'Sfiga'
        };
        return LABELS[type];
    };

    /** Handle edit button */
    const handleEdit = (ability: Ability) => {
        abilitiesManager.showEdit(ability);
    };

    /** Handle toggle active with confirmation */
    const handleToggleActive = async (ability: Ability) => {
        if (ability.is_active) {
            // Deactivating -- check usage first
            const usage = await abilitiesManager.getUsageInfo(ability.id);
            if (usage && usage.character_count > 0) {
                try {
                    await modalsManager.openModal('confirmation', 'md', {
                        title: 'Disattiva abilita',
                        message: `L'abilita "${ability.name}" e utilizzata da ${usage.character_count} personagg${usage.character_count === 1 ? 'io' : 'i'}: ${usage.character_names.join(', ')}. Non sara piu disponibile per la selezione. Procedere?`,
                        confirm_label: 'Disattiva',
                        confirm_color: 'warning'
                    });
                    await abilitiesManager.toggleActive(ability.id, false);
                } catch {
                    // User cancelled
                }
                return;
            }
        }
        await abilitiesManager.toggleActive(ability.id, !ability.is_active);
    };
</script>

<div class="ability-list-container">
    <div class="toolbar">
        <div class="filters">
            <Input
                type="text"
                placeholder="Cerca per nome..."
                bind:value={search_text}
                class="search-input"
            />
            <select class="form-select filter-select" bind:value={filter_type}>
                <option value="">Tutti i tipi</option>
                <option value="race_at_birth">Nascita</option>
                <option value="race">Razza</option>
                <option value="common">Comune</option>
                <option value="flaw">Sfiga</option>
            </select>
            <select class="form-select filter-select" bind:value={filter_use_type}>
                <option value="">Attiva/Passiva</option>
                <option value="active">Attiva</option>
                <option value="passive">Passiva</option>
            </select>
        </div>
        <Button color="primary" onclick={() => abilitiesManager.showCreate()}>
            + Crea Abilita
        </Button>
    </div>

    <div class="list-header">
        <span class="count">{filtered_abilities.length} abilita</span>
    </div>

    {#if is_loading}
        <div class="loading-state">
            <Spinner color="primary" />
        </div>
    {:else if filtered_abilities.length === 0}
        <div class="empty-state">
            <p class="text-muted">Nessuna abilita trovata</p>
        </div>
    {:else}
        <div class="ability-table-wrapper">
            <table class="table table-hover table-sm">
                <thead>
                    <tr>
                        <th>Nome</th>
                        <th>Tipo</th>
                        <th>Uso</th>
                        <th>Costo</th>
                        <th>Stato</th>
                        <th>Azioni</th>
                    </tr>
                </thead>
                <tbody>
                    {#each filtered_abilities as ability (ability.id)}
                        <tr class:inactive={!ability.is_active}>
                            <td>{capitalize(ability.name)}</td>
                            <td>
                                <Badge color={getTypeBadgeColor(ability.type)}>
                                    {getTypeLabel(ability.type)}
                                </Badge>
                            </td>
                            <td>
                                <Badge color={ability.use_type === 'active' ? 'primary' : 'secondary'}>
                                    {ability.use_type === 'active' ? 'Attiva' : 'Passiva'}
                                </Badge>
                            </td>
                            <td>{ability.cost}</td>
                            <td>
                                <Badge color={ability.is_active ? 'success' : 'danger'}>
                                    {ability.is_active ? 'Attiva' : 'Inattiva'}
                                </Badge>
                            </td>
                            <td class="actions">
                                <Button
                                    color="outline-primary"
                                    size="sm"
                                    onclick={() => handleEdit(ability)}
                                    aria-label="Modifica"
                                >
                                    Modifica
                                </Button>
                                <Button
                                    color={ability.is_active ? 'outline-warning' : 'outline-success'}
                                    size="sm"
                                    onclick={() => handleToggleActive(ability)}
                                    aria-label={ability.is_active ? 'Disattiva' : 'Attiva'}
                                >
                                    {ability.is_active ? 'Disattiva' : 'Attiva'}
                                </Button>
                            </td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>
    {/if}
</div>

<style>
    .ability-list-container {
        display: flex;
        flex-direction: column;
        gap: 1rem;
    }

    .toolbar {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 1rem;
        flex-wrap: wrap;
    }

    .filters {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
        flex: 1;
    }

    .filters :global(.search-input) {
        max-width: 250px;
    }

    .filter-select {
        max-width: 180px;
    }

    .list-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
    }

    .count {
        font-size: 0.875rem;
        color: var(--bs-secondary);
    }

    .ability-table-wrapper {
        max-height: 60vh;
        overflow-y: auto;
    }

    .inactive td:not(.actions) {
        opacity: 0.5;
    }

    .actions {
        display: flex;
        gap: 0.25rem;
        white-space: nowrap;
    }

    .loading-state,
    .empty-state {
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 200px;
    }

    th {
        position: sticky;
        top: 0;
        background: var(--bs-body-bg);
        z-index: 1;
    }
</style>
