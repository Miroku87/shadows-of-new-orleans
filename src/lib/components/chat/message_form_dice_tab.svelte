<script lang="ts">
    import {
        Button,
        Input,
        FormGroup,
        Card,
        CardBody,
        Row,
        Col,
        Icon,
        Tooltip
    } from "@sveltestrap/sveltestrap";
    import type { DiceRollFormData, MessageType, SendMessageFormData } from "$lib/types/chat";
    import { type MinimalCharacter } from "$lib/types/character";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { characterAbilitiesToArray } from "$lib/utils/abilities";
    import { capitalize } from "$lib/utils/strings";
    import InputAutocomplete from "$components/ui/input_autocomplete.svelte";
    import { DICE_TYPES, DEFAULT_DICE_SIDES } from "$config";
    import type { Ability } from "$lib/types/ability";
    import { ABILITY_ID_PERCEPTION, ABILITY_ID_WILD_MAGIC } from "$config/abilities";
    import { SKILL_LABELS } from "$lib/utils/skills";

    interface Props {
        characters_in_location: Array<{ id: number; name: string }>;
        onmessagesubmit: (data: SendMessageFormData) => Promise<void>;
    }

    let {
        characters_in_location,
        onmessagesubmit
    }: Props = $props();

    let whisper_recipients: MinimalCharacter[] = $state([]);

    let is_submitting = $state(false);
    let dice_rolls: DiceRollFormData[] = $state([
        {
            dice_sides: DEFAULT_DICE_SIDES,
            ability_id: null,
            extra_modifier: 0,
            visible_for_players: true
        }
    ]);
    let message_type: MessageType = $derived(
        whisper_recipients.length === 0 ? "dice_roll_only" : "dice_roll_only_whisper"
    );
    let logged_character = $derived(characterManager.getCharacter());
    let character_abilities: Ability[] = $derived.by(() => {
        if (!logged_character) return [];

        return characterAbilitiesToArray(logged_character.abilities).filter(
            (a) => a.use_type === "active"
        );
    });

    /**
     * Checks if submit button should be enabled
     */
    const can_submit = $derived.by(() => {
        return dice_rolls.length > 0;
    });

    /**
     * Adds a new dice roll
     */
    const addDiceRoll = () => {
        const new_dice_roll: DiceRollFormData = {
            dice_sides: DEFAULT_DICE_SIDES,
            ability_id: null,
            extra_modifier: 0,
            visible_for_players: true
        };

        dice_rolls.push(new_dice_roll);
    };

    /**
     * Removes a dice roll at index
     */
    const removeDiceRoll = (index: number) => {
        const new_dice_rolls = dice_rolls.filter((_, i) => i !== index);
        dice_rolls = new_dice_rolls;
    };

    /**
     * Updates roll type
     */
    const updateRollType = (e: Event, index: number) => {
        const target = e.target as HTMLSelectElement;
        const selected_option = target.options[target.selectedIndex];
        const optgroup = selected_option.parentElement as HTMLOptGroupElement;

        switch (optgroup.label) {
            case "Speciali": {
                const special_id = parseInt(target.value);
                if (special_id === ABILITY_ID_PERCEPTION) {
                    updateAbilityWithSkillOverride(index, special_id, "intelligence");
                } else if (special_id === ABILITY_ID_WILD_MAGIC) {
                    updateWildMagicRoll(index);
                }
                break;
            }
            case "Caratteristiche":
                updateSkill(index, target.value);
                break;
            case "Abilità": {
                const ability_id = parseInt(target.value);
                updateAbility(index, ability_id);
                break;
            }
            default:
                updateAbility(index, null);
        }
    };

    /**
     * Updates skill for a roll
     */
    const updateSkill = (index: number, skill: string) => {
        const new_dice_rolls = [...dice_rolls];
        new_dice_rolls[index] = { ...new_dice_rolls[index], skill_name: skill, ability_id: null };
        dice_rolls = new_dice_rolls;
    };

    /**
     * Updates ability for a roll
     */
    const updateAbility = (index: number, ability_id: number | null) => {
        const new_dice_rolls = [...dice_rolls];
        new_dice_rolls[index] = { ...new_dice_rolls[index], ability_id, skill_name: undefined };
        dice_rolls = new_dice_rolls;
    };

    /**
     * Updates ability with skill override (for pseudo-abilities like Percezione)
     */
    const updateAbilityWithSkillOverride = (
        index: number,
        ability_id: number,
        skill_override: string
    ) => {
        const new_dice_rolls = [...dice_rolls];
        new_dice_rolls[index] = {
            ...new_dice_rolls[index],
            ability_id,
            skill_name: undefined,
            ability_skill_override: skill_override
        };
        dice_rolls = new_dice_rolls;
    };

    /**
     * Updates roll to wild magic (forced d100, no modifiers)
     */
    const updateWildMagicRoll = (index: number) => {
        const new_dice_rolls = [...dice_rolls];
        new_dice_rolls[index] = {
            ...new_dice_rolls[index],
            ability_id: ABILITY_ID_WILD_MAGIC,
            skill_name: undefined,
            ability_skill_override: undefined,
            dice_sides: 100,
            extra_modifier: 0
        };
        dice_rolls = new_dice_rolls;
    };

    /**
     * Updates extra modifier for a roll
     */
    const updateExtraModifier = (index: number, modifier: number) => {
        const new_dice_rolls = [...dice_rolls];
        new_dice_rolls[index] = { ...new_dice_rolls[index], extra_modifier: modifier };
        dice_rolls = new_dice_rolls;
    };

    /**
     * Updates dice sides for a roll
     */
    const updateDiceSides = (index: number, dice_sides: number) => {
        const new_dice_rolls = [...dice_rolls];
        new_dice_rolls[index] = { ...new_dice_rolls[index], dice_sides };
        dice_rolls = new_dice_rolls;
    };

    /**
     * Handles form submission
     */
    const handleSubmit = async () => {
        if (!can_submit) return;
        is_submitting = true;

        const form_data: SendMessageFormData = {
            message_type,
            message: undefined,
            character_tag: undefined,
            message_tag: undefined,
            whisper_recipients: whisper_recipients.map((c) => c.id),
            is_master_group_whisper: whisper_recipients.find((r) => r.id === 0) !== undefined,
            dice_rolls
        };

        try {
            await onmessagesubmit(form_data);

            // Reset form on success
            whisper_recipients = [];
            dice_rolls = [
                {
                    dice_sides: DEFAULT_DICE_SIDES,
                    ability_id: null,
                    extra_modifier: 0,
                    visible_for_players: true
                }
            ];
        } catch (error) {
            console.error("Error submitting dice roll:", JSON.stringify(error, null, 5));
        } finally {
            is_submitting = false;
        }
    };
</script>

<div class="message-form-dice-tab min-h-100">
    <Row class="d-flex justify-content-center align-items-center min-h-100">
        <Col>
            <InputAutocomplete
                id="whisper-recipients"
                name="whisper-recipients"
                class="toolbar-autocomplete"
                placeholder="Mostra i tiri solo a..."
                items={[
                    { id: 0, name: "Master" },
                    ...characters_in_location.filter((c) => c.id !== logged_character?.id)
                ]}
                allow_duplicates={false}
                search_field="name"
                display_field="name"
                unique_field="id"
                show_on_focus={true}
                initial_items_count={1}
                bind:selected_items={whisper_recipients} />
            {#if dice_rolls.length === 0}
                <div class="text-center text-muted mt-1">
                    <p>Non hai ancora aggiunto tiri di dado.</p>
                    <p class="small">Clicca su "Aggiungi Tiro" per iniziare.</p>
                </div>
            {:else}
                <div class="dice-rolls-list mt-1">
                    {#each dice_rolls as dice_roll, index}
                        <Card class="mb-1">
                            <CardBody>
                                <Row>
                                    <!-- Ability -->
                                    <Col md="4">
                                        <FormGroup floating label="Tipo di Tiro">
                                            <Input
                                                type="select"
                                                id="ability-{index}"
                                                data-testid="ability-{index}"
                                                value={dice_roll.ability_id ||
                                                    dice_roll.skill_name ||
                                                    ""}
                                                onchange={(e) => {
                                                    updateRollType(e, index);
                                                }}>
                                                <option value="">Tiro puro</option>
                                                <optgroup label="Speciali">
                                                    <option value={ABILITY_ID_PERCEPTION}>
                                                        Percezione
                                                    </option>
                                                    <option value={ABILITY_ID_WILD_MAGIC}>
                                                        Magia Selvaggia
                                                    </option>
                                                </optgroup>
                                                <optgroup label="Caratteristiche">
                                                    {#each Object.entries(SKILL_LABELS) as skill}
                                                        <option value={skill[0]}>
                                                            {capitalize(skill[1])}
                                                        </option>
                                                    {/each}
                                                </optgroup>
                                                <optgroup label="Abilità">
                                                    {#each character_abilities as ability}
                                                        <option value={ability.id}>
                                                            {capitalize(ability.name)}
                                                        </option>
                                                    {/each}
                                                </optgroup>
                                            </Input>
                                        </FormGroup>
                                    </Col>

                                    <!-- Dice Type Selector -->
                                    <Col md="3">
                                        <FormGroup floating label="Tipo Dado">
                                            <Input
                                                type="select"
                                                id="dice-type-{index}"
                                                data-testid="dice-type-{index}"
                                                value={dice_roll.dice_sides}
                                                disabled={dice_roll.ability_id !== null}
                                                onchange={(e) => {
                                                    const value = (e.target as HTMLSelectElement)
                                                        .value;
                                                    updateDiceSides(index, parseInt(value));
                                                }}>
                                                {#each DICE_TYPES as dice_type}
                                                    <option value={dice_type}>d{dice_type}</option>
                                                {/each}
                                            </Input>
                                        </FormGroup>
                                    </Col>

                                    <!-- Extra Modifier -->
                                    <Col md="3">
                                        <FormGroup floating label="Modificatore Extra">
                                            <Input
                                                type="number"
                                                id="extra-modifier-{index}"
                                                data-testid="extra-modifier-{index}"
                                                value={dice_roll.extra_modifier}
                                                disabled={dice_roll.ability_id === ABILITY_ID_WILD_MAGIC}
                                                oninput={(e) =>
                                                    updateExtraModifier(
                                                        index,
                                                        parseInt(
                                                            (e.target as HTMLInputElement).value
                                                        ) || 0
                                                    )} />
                                        </FormGroup>
                                    </Col>
                                    {#if logged_character?.is_master}
                                        <Col class="d-flex justify-content-center">
                                            {#if dice_roll.visible_for_players}
                                                <Button
                                                    color="info"
                                                    class="w-100"
                                                    id="hide-{index}"
                                                    outline
                                                    onclick={() =>
                                                        (dice_roll.visible_for_players = false)}>
                                                    <Icon name="eye-slash-fill" />
                                                </Button>
                                                <Tooltip target="hide-{index}">
                                                    Nascondi ai giocatori
                                                </Tooltip>
                                            {:else}
                                                <Button
                                                    color="info"
                                                    class="w-100"
                                                    id="show-{index}"
                                                    outline
                                                    onclick={() =>
                                                        (dice_roll.visible_for_players = true)}>
                                                    <Icon name="eye-fill" />
                                                </Button>
                                                <Tooltip target="show-{index}">
                                                    Mostra ai giocatori
                                                </Tooltip>
                                            {/if}
                                        </Col>
                                    {/if}
                                    <Col class="d-flex justify-content-center">
                                        <Button
                                            color="danger"
                                            class="w-100"
                                            outline
                                            data-testid="remove-dice-roll-{index}"
                                            onclick={() => removeDiceRoll(index)}>
                                            <Icon name="trash-fill" />
                                        </Button>
                                    </Col>
                                </Row>
                            </CardBody>
                        </Card>
                    {/each}
                </div>
            {/if}
        </Col>
        <Col md="2" class="buttons h-100 align-self-stretch">
            <div class=" d-flex flex-column justify-content-start gap-2">
                <Button color="info" size="sm" onclick={addDiceRoll}>
                    <Icon name="plus-circle" />
                    Aggiungi Tiro
                </Button>
                <Button
                    color="primary"
                    disabled={!can_submit}
                    onclick={handleSubmit}
                    class={`submit-btn ${is_submitting ? "disabled" : ""}`}>
                    {is_submitting ? "Tiro in corso..." : "Tira Dadi"}
                </Button>
            </div>
        </Col>
    </Row>
</div>

<style>
    .message-form-dice-tab {
        padding: 1rem;
    }

    .message-form-dice-tab :global(.form-floating) {
        margin: 0 !important;
    }

    .message-form-dice-tab :global(.buttons) {
        position: sticky;
        top: 1rem;
    }

    .message-form-dice-tab :global(.toolbar-autocomplete .input-wrapper.form-control) {
        padding: 0.1rem;
    }
</style>
