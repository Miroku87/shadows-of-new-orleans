<script lang="ts">
    import { asset } from "$app/paths";
    import { type Asset } from "$app/types";
    import { appStateManager } from "$lib/managers/app_state_manager.svelte";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import {
        ROLE_ADMIN,
        ROLE_PLAYER,
        STATUS_APPROVED,
        STATUS_DRAFT,
        STATUS_PENDING_APPROVAL,
        type PrivateCharacter,
        type PublicCharacter
    } from "$lib/types/character";
    import { translateRace, translateSubRace } from "$lib/utils/character";
    import { capitalize, sanitizeHTML } from "$lib/utils/strings";
    import { DEFAULT_MESSAGE_TYPE_FROM_EXTERNAL } from "$lib/config/private_messaging";
    import {
        Badge,
        Button,
        Card,
        CardBody,
        Col,
        Icon,
        Row,
        Tooltip
    } from "@sveltestrap/sveltestrap";

    interface Props {
        character: PublicCharacter | PrivateCharacter;
    }

    let { character }: Props = $props();
    let logged_character: PrivateCharacter | null = $derived(characterManager.getCharacter());
    let private_opened_character: PrivateCharacter | null = $derived(
        "private_background" in character ? (character as PrivateCharacter) : null
    );
    let is_owner: boolean = $derived(logged_character?.id === character.id);
    let sanitized_bg: string = $derived(sanitizeHTML(character.public_background || ""));

    const updateCharacter = async (action: "approve" | "disapprove" | "reset_last_xp_spent_at") => {
        if (!private_opened_character) return;

        let updates_body: Record<string, unknown> = {};
        let message: string = "";
        switch (action) {
            case "approve":
                updates_body.status = STATUS_APPROVED;
                message = "Personaggio approvato con successo";
                break;
            case "disapprove":
                updates_body.status = STATUS_DRAFT;
                message = "Personaggio disapprovato con successo";
                break;
            case "reset_last_xp_spent_at":
                updates_body.last_xp_spent_at = null;
                message = "Ultima spesa di XP resettata con successo";
                break;
        }

        try {
            const response = await fetch(`/api/characters/${private_opened_character.id}`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "include",
                body: JSON.stringify(updates_body)
            });

            if (!response.ok) {
                const error_data = await response.json();
                throw new Error(
                    error_data.message || "Errore durante l'aggiornamento del personaggio"
                );
            }

            const updated_character = (await response.json()) as PrivateCharacter;
            character = updated_character;

            appStateManager.message = {
                text: message,
                type: "success",
                title: "Operazione riuscita!"
            };
        } catch (e: unknown) {
            appStateManager.message = {
                text: (e as Error).message,
                type: "error",
                title: "Errore"
            };
        }
    };

    /**
     * Opens the messaging modal with preselected recipient
     */
    const sendPrivateMessage = () => {
        if (!character) return;
        modalsManager.openModal("private_messages", "xl", {
            initial_view: "compose",
            initial_type: DEFAULT_MESSAGE_TYPE_FROM_EXTERNAL,
            preselected_recipient_ids: [character.id]
        });
    };

    /**
     * Soft deletes the character after confirmation (admin only)
     */
    const deleteCharacter = async () => {
        if (!private_opened_character) return;

        try {
            await modalsManager.openModal<boolean>("confirmation", "sm", {
                title: "Elimina personaggio",
                message: `Sei sicuro di voler eliminare <strong>${private_opened_character.name}</strong>? Il personaggio non sarà più visibile ma i dati saranno conservati.`,
                confirm_text: "Elimina",
                cancel_text: "Annulla"
            });

            const response = await fetch(`/api/characters/${private_opened_character.id}`, {
                method: "DELETE",
                credentials: "include"
            });

            if (!response.ok) {
                const error_data = await response.json();
                throw new Error(
                    error_data.message || "Errore durante l'eliminazione del personaggio"
                );
            }

            appStateManager.message = {
                text: `${private_opened_character.name} è stato eliminato con successo`,
                type: "success",
                title: "Personaggio eliminato"
            };

            modalsManager.closeModal("character_sheet");
        } catch {
            // Modal was cancelled - do nothing
        }
    };
</script>

<Col class="appearance-sheet p-3">
    <Row>
        <Col md="4">
            <Row>
                <div
                    class="avatar"
                    style:--bg-url={`url(${asset(character.profile_image as Asset)})`}>
                    <div class="badges">
                        <Badge>
                            {capitalize(translateRace(character.race!))}
                        </Badge>
                        {#if character.sub_race}
                            <Badge>{capitalize(translateSubRace(character.sub_race))}</Badge>
                        {/if}
                    </div>
                </div>
            </Row>

            <Row class="mt-2">
                <Card>
                    <CardBody>
                        <Row>
                            <Col md="6">Colore occhi</Col>
                            <Col md="6">
                                {character.eyes_color ? capitalize(character.eyes_color) : "N/D"}
                            </Col>
                        </Row>
                    </CardBody>
                </Card>
            </Row>

            <Row class="mt-2">
                <Card>
                    <CardBody>
                        <Row>
                            <Col md="6">Colore capelli</Col>
                            <Col md="6">
                                {character.hair_color ? capitalize(character.hair_color) : "N/D"}
                            </Col>
                        </Row>
                    </CardBody>
                </Card>
            </Row>

            <Row class="mt-2">
                <Card>
                    <CardBody>
                        <Row>
                            <Col md="6">Altezza</Col>
                            <Col md="6">
                                {character.height ? `${character.height} cm` : "N/D"}
                            </Col>
                        </Row>
                    </CardBody>
                </Card>
            </Row>

            <Row class="mt-2">
                <Card>
                    <CardBody>
                        <Row>
                            <Col md="6">Età apparente</Col>
                            <Col md="6">
                                {character.apparent_age ? `${character.apparent_age}` : "N/D"}
                            </Col>
                        </Row>
                    </CardBody>
                </Card>
            </Row>

            {#if private_opened_character && logged_character?.role !== ROLE_PLAYER}
                {#if private_opened_character.status === STATUS_PENDING_APPROVAL}
                    <Row class="mt-2">
                        <Button
                            id="approve-btn"
                            color="success"
                            onclick={() => updateCharacter("approve")}>
                            Approva
                        </Button>
                        <Tooltip placement="right" target="approve-btn" theme="light">
                            Il personaggio potrà iniziare a giocare.
                        </Tooltip>
                    </Row>
                {/if}
                {#if private_opened_character.status === STATUS_PENDING_APPROVAL || private_opened_character.status === STATUS_APPROVED}
                    <Row class="mt-2">
                        <Button
                            id="disapprove-btn"
                            color="danger"
                            onclick={() => updateCharacter("disapprove")}>
                            Disapprova
                        </Button>
                        <Tooltip placement="right" target="disapprove-btn" theme="light">
                            Il personaggio tornerà in bozza e il giocatore potrà fare modifiche.
                        </Tooltip>
                    </Row>
                {/if}

                {#if private_opened_character.last_xp_spent_at !== null}
                    <Row class="mt-2">
                        <Button
                            id="last-xp-spent-at-btn"
                            color="info"
                            onclick={() => updateCharacter("reset_last_xp_spent_at")}>
                            Resetta data ultima spesa XP
                        </Button>
                        <Tooltip placement="right" target="last-xp-spent-at-btn" theme="light">
                            Il personaggio potrà acquistare abilità e caratteristiche con i suoi XP.
                        </Tooltip>
                    </Row>
                {/if}

                {#if logged_character?.role === ROLE_ADMIN && !is_owner}
                    <Row class="mt-2">
                        <Button
                            id="delete-character-btn"
                            color="danger"
                            outline
                            onclick={deleteCharacter}>
                            <Icon name="trash" /> Elimina personaggio
                        </Button>
                        <Tooltip placement="right" target="delete-character-btn" theme="light">
                            Elimina il personaggio. I dati saranno conservati ma non sarà più visibile.
                        </Tooltip>
                    </Row>
                {/if}
            {/if}
        </Col>
        <Col class="background">{@html sanitized_bg}</Col>
    </Row>
</Col>

<style>
    .avatar {
        height: 50dvh;
        background-image: var(--bg-url);
        background-repeat: no-repeat;
        background-position: center;
        background-size: cover;
        position: relative;
    }

    .badges {
        position: absolute;
        bottom: 0.5rem;
        right: 0.5rem;
    }

    :global(.appearance-sheet .background) {
        position: relative;
        overflow-x: auto;
    }
</style>
