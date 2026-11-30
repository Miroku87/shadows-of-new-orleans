<script lang="ts">
    import type { PublicCharacter } from "$lib/types/character";
    import {
        Accordion,
        AccordionItem,
        Badge,
        Card,
        CardBody,
        Col,
        Row
    } from "@sveltestrap/sveltestrap";
    import AbilitiesReadonly from "./abilities_readonly.svelte";
    import Loading from "$components/ui/loading.svelte";
    import { SKILL_LABELS } from "$lib/utils/skills";
    import { capitalize, sanitizeHTML } from "$lib/utils/strings";

    interface Props {
        character: PublicCharacter;
        active?: boolean;
    }

    const { character, active = false }: Props = $props();
</script>

{#if !active || !character}
    <Loading class="mt-3" />
{:else}
    <Col class="appearance-sheet p-3">
        <Row>
            <h2>Caratteristiche</h2>
        </Row>
        <Row>
            <div class="skills-grid">
                {#each Object.entries(character.skills_set) as [skill_key, skill_data]}
                    <Card class="skill-card">
                        <CardBody>
                            <div class="skill-name">
                                {capitalize(SKILL_LABELS[skill_key]).substring(0, 3)}
                            </div>
                            <div class="skill-value">
                                {skill_data.total}
                            </div>
                            {#if skill_data.bonus !== 0}
                                <Badge class="skill-bonus-badge">
                                    {skill_data.value}
                                    {skill_data.bonus >= 0 ? "+" : ""}
                                    {skill_data.bonus}
                                </Badge>
                            {/if}
                        </CardBody>
                    </Card>
                {/each}
            </div>
        </Row>
        <Row class="mt-2">
            <h2>Abilità</h2>
            <Accordion>
                <AccordionItem header="Abilità di nascita">
                    {#if character.race && character.abilities.race_at_birth.length > 0}
                        <AbilitiesReadonly
                            abilities={character.abilities.race_at_birth}
                            max_height="50dvh" />
                    {:else}
                        Nessuna abilità disponibile.
                    {/if}
                </AccordionItem>
                <AccordionItem header="Abilità di razza">
                    {#if character.race && character.abilities.race.length > 0}
                        <AbilitiesReadonly
                            abilities={character.abilities.race}
                            max_height="50dvh" />
                    {:else}
                        Nessuna abilità disponibile.
                    {/if}
                </AccordionItem>
                <AccordionItem header="Abilità comuni">
                    {#if character.race && character.abilities.common.length > 0}
                        <AbilitiesReadonly
                            abilities={character.abilities.common}
                            max_height="50dvh" />
                    {:else}
                        Nessuna abilità disponibile.
                    {/if}
                </AccordionItem>
                <AccordionItem header="Sfighe">
                    {#if character.race && character.abilities.flaws.length > 0}
                        <AbilitiesReadonly
                            abilities={character.abilities.flaws}
                            max_height="50dvh" />
                    {:else}
                        Nessuna abilità disponibile.
                    {/if}
                </AccordionItem>
            </Accordion>
        </Row>
        <Row class="mt-2 master-notes">
            <h2>Note Master</h2>
            <Card>
                <CardBody>
                    {#if !character.public_master_notes || character.public_master_notes?.trim() === ""}
                        Al momento non c'è nessuna nota da mostrare.
                    {:else}
                        <div class="rendered-html">
                            {@html sanitizeHTML(character.public_master_notes)}
                        </div>
                    {/if}
                </CardBody>
            </Card>
        </Row>
    </Col>
{/if}

<style>
    .skills-grid {
        display: flex;
        flex-wrap: wrap;
        align-content: stretch;
        gap: 1rem;
        width: 100%;
        margin-top: 1rem;
    }

    :global(.card-body) {
        padding: 1rem;
    }

    :global(.appearance-sheet .skill-card) {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        transition: box-shadow 0.2s ease;
        border: 1px solid var(--line);
        background-color: var(--surface-raised);
        text-align: center;
        flex: 1 1 auto;
        min-width: min-content;
    }

    :global(.appearance-sheet .skill-card .skill-card:hover) {
        box-shadow: var(--shadow-panel);
    }

    :global(.appearance-sheet .skill-card .skill-name) {
        font-family: var(--font-ui);
        font-size: 0.875rem;
        font-weight: 500;
        color: var(--ink-muted);
        text-transform: uppercase;
        letter-spacing: 0.5px;
        margin-bottom: 0rem;
    }

    :global(.appearance-sheet .skill-card .skill-value) {
        font-family: var(--font-ui);
        font-size: 1.25rem;
        font-weight: 700;
        color: var(--ink);
        position: relative;
    }

    :global(.appearance-sheet .skill-card .skill-bonus-badge) {
        font-size: 0.7rem;
    }

    :global(.appearance-sheet .master-notes) {
        padding: 0 12px;
    }
</style>
