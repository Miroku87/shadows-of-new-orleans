<script lang="ts">
    import type { Ability } from "$lib/types/ability";
    import type { AbilityPurchaseMode } from "$lib/types/form";
    import { Badge, Card, CardBody, CardHeader, Table } from "@sveltestrap/sveltestrap";
    import { calculateAbilityCost } from "$lib/utils/abilities";
    import { capitalize, translateRequirement } from "$lib/utils/strings";
    import { SKILL_LABELS } from "$lib/utils/skills";

    interface Props {
        ability: Ability | null;
        mode: AbilityPurchaseMode;
        cost_override?: number;
        cost_unit?: string;
    }

    let { ability, mode, cost_override, cost_unit = "PX" }: Props = $props();

    const is_tiered = $derived(mode === "tiered_cost" && ability?.is_upgradable);
    const description = $derived(ability ? ability.description.replaceAll(/\n/g, "<br />") : "");

    /**
     * Get the display cost for an ability
     * Uses cost_override if provided, otherwise ability.cost
     */
    const getDisplayCost = (): number => {
        if (!ability) return 0;
        return cost_override !== undefined ? cost_override : ability.cost;
    };

    /**
     * Get the cost for a specific level
     * Uses cost_override if provided, otherwise calculateAbilityCost
     */
    const getCostForLevel = (level: "base" | "medium" | "expert"): number => {
        return cost_override !== undefined ? cost_override : calculateAbilityCost(level);
    };
</script>

{#if ability}
    <Card>
        <CardHeader>
            <div class="header-content">
                <h5 class="mb-0">{capitalize(ability.name)}</h5>
                <div class="badges">
                    <Badge color={ability.use_type === "active" ? "primary" : "secondary"}>
                        {ability.use_type === "active" ? "Attiva" : "Passiva"}
                    </Badge>
                    {#if ability.type === "flaw"}
                        <Badge color="warning">Sfiga</Badge>
                    {/if}
                    {#if ability.type === "race_at_birth"}
                        <Badge color="info">Alla nascita</Badge>
                    {/if}
                </div>
            </div>
        </CardHeader>
        <CardBody>
            <div class="detail-section">
                <h6>Descrizione</h6>
                <p>{@html description}</p>
            </div>

            {#if is_tiered}
                <div class="detail-section">
                    <h6>Costi per livello</h6>
                    <Table size="sm" bordered>
                        <thead>
                            <tr>
                                <th>Livello</th>
                                <th>Costo totale</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>Base</td>
                                <td>{getCostForLevel("base")} {cost_unit}</td>
                            </tr>
                            <tr>
                                <td>Medio</td>
                                <td>{getCostForLevel("medium")} {cost_unit}</td>
                            </tr>
                            <tr>
                                <td>Esperto</td>
                                <td>{getCostForLevel("expert")} {cost_unit}</td>
                            </tr>
                        </tbody>
                    </Table>
                </div>
            {:else if mode === "single_cost"}
                <div class="detail-section">
                    <h6>Costo</h6>
                    <p><strong>{getDisplayCost()} {cost_unit}</strong></p>
                </div>
            {/if}

            {#if ability.requirements}
                <div class="detail-section">
                    <h6>Requisiti</h6>
                    {#if ability.requirements.skills && ability.requirements.skills.length > 0}
                        <div class="requirement-group">
                            <strong>Skill:</strong>
                            <ul>
                                {#each ability.requirements.skills as skill_req}
                                    <li>
                                        {capitalize(SKILL_LABELS[skill_req.skill])} ≥ {skill_req.min_value}
                                    </li>
                                {/each}
                            </ul>
                        </div>
                    {/if}
                    {#if ability.requirements.abilities && ability.requirements.abilities.length > 0}
                        <div class="requirement-group">
                            <strong>Abilità:</strong>
                            <ul>
                                {#each ability.requirements.abilities as ability_req}
                                    <li>{translateRequirement(ability_req)}</li>
                                {/each}
                            </ul>
                        </div>
                    {/if}
                </div>
            {/if}

            {#if ability.skills_modified && ability.skills_modified.length > 0}
                <div class="detail-section">
                    <h6>Skill modificate</h6>
                    <div class="stat-badges">
                        {#each ability.skills_modified as stat}
                            <Badge color="success">{capitalize(SKILL_LABELS[stat]) || stat}</Badge>
                        {/each}
                    </div>
                </div>
            {/if}

            {#if ability.duration}
                <div class="detail-section">
                    <h6>Durata</h6>
                    <p>
                        {#if ability.duration.type === "combat"}
                            {ability.duration.turns} azion{ability.duration.turns > 1 ? "i" : "o"}
                        {:else if ability.duration.type === "real_time" && ability.duration.hours}
                            {ability.duration.hours} or{ability.duration.hours > 1 ? "e" : "a"}
                        {/if}
                    </p>
                </div>
            {/if}

            {#if ability.races.length > 0}
                <div class="detail-section">
                    <h6>Razze compatibili</h6>
                    <div class="stat-badges">
                        {#each ability.races as race}
                            <Badge color="info">{race}</Badge>
                        {/each}
                    </div>
                </div>
            {/if}

            {#if ability.sub_races.length > 0}
                <div class="detail-section">
                    <h6>Sottorazze compatibili</h6>
                    <div class="stat-badges">
                        {#each ability.sub_races as sub_race}
                            <Badge color="info">{sub_race}</Badge>
                        {/each}
                    </div>
                </div>
            {/if}
        </CardBody>
    </Card>
{:else}
    <div class="empty-state">
        <p class="text-muted">Seleziona un'abilità per visualizzarne i dettagli</p>
    </div>
{/if}

<style>
    .header-content {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.5rem;
    }

    .badges {
        display: flex;
        gap: 0.25rem;
        flex-wrap: wrap;
    }

    .detail-section {
        margin-bottom: 1.5rem;
    }

    .detail-section:last-child {
        margin-bottom: 0;
    }

    .detail-section h6 {
        margin-bottom: 0.5rem;
        color: var(--bs-secondary);
        font-weight: 600;
    }

    .detail-section p {
        margin-bottom: 0;
    }

    .requirement-group {
        margin-bottom: 0.5rem;
    }

    .requirement-group:last-child {
        margin-bottom: 0;
    }

    .requirement-group ul {
        margin-bottom: 0;
        margin-top: 0.25rem;
    }

    .stat-badges {
        display: flex;
        gap: 0.25rem;
        flex-wrap: wrap;
    }

    .empty-state {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 100%;
        min-height: 300px;
    }
</style>
