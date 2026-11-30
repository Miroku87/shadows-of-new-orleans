<script lang="ts">
    import type { PrivateCharacter } from "$lib/types/character";
    import { deduceNetworth } from "$lib/utils/character";
    import { capitalize, removeHTML, sanitizeHTML } from "$lib/utils/strings";
    import { Card, CardBody, Col, Row } from "@sveltestrap/sveltestrap";

    interface Props {
        character: PrivateCharacter;
    }

    const { character }: Props = $props();

    const networth_label = $derived(capitalize(deduceNetworth(character.abilities)));
</script>

<Col class="private-section p-3">
    <Row class="mb-3">
        <Col xs="12" sm="3" class="mb-2 mb-sm-0">
            <div class="info-box">
                <div class="info-label">Esperienza Accumulata</div>
                <div class="info-value">{character.experience}</div>
            </div>
        </Col>
        <Col xs="12" sm="3" class="mb-2 mb-sm-0">
            <div class="info-box">
                <div class="info-label">Età Reale Personaggio</div>
                <div class="info-value">{character.real_age} anni</div>
            </div>
        </Col>
        <Col xs="12" sm="3">
            <div class="info-box">
                <div class="info-label">Patrimonio</div>
                <div class="info-value">{networth_label}</div>
            </div>
        </Col>
    </Row>

    <Row class="mb-3">
        <h2>Note Master Private</h2>
        <Card>
            <CardBody>
                {#if !character.private_master_notes || character.private_master_notes?.trim() === ""}
                    Al momento non ci sono note private da mostrare.
                {:else}
                    <div class="rendered-html">
                        {@html sanitizeHTML(character.private_master_notes)}
                    </div>
                {/if}
            </CardBody>
        </Card>
    </Row>

    <Row class="mb-3">
        <h2>Background Privato</h2>
        <Card>
            <CardBody>
                {#if !character.private_background || character.private_background?.trim() === ""}
                    Al momento non c'è nessun background privato da mostrare.
                {:else}
                    {removeHTML(character.private_background)}
                {/if}
            </CardBody>
        </Card>
    </Row>
</Col>

<style>
    .info-box {
        padding: 1rem;
        border: 1px solid var(--line);
        border-radius: 0.375rem;
        background-color: var(--surface-raised);
        text-align: center;
    }

    .info-label {
        font-family: var(--font-ui);
        font-size: 0.875rem;
        font-weight: 500;
        color: var(--ink-muted);
        text-transform: uppercase;
        letter-spacing: 0.5px;
        margin-bottom: 0.5rem;
    }

    .info-value {
        font-family: var(--font-ui);
        font-size: 1.25rem;
        font-weight: 700;
        color: var(--ink);
    }
</style>
