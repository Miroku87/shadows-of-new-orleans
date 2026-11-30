<script lang="ts">
    import {
        Accordion,
        AccordionItem,
        Button,
        Col,
        FormGroup,
        Input,
        Row
    } from "@sveltestrap/sveltestrap";
    import ImageInput from "$components/form/image_input.svelte";
    import { appStateManager } from "$lib/managers/app_state_manager.svelte";
    import type { AbilitiesByType, Ability } from "$lib/types/ability";
    import type { PrivateCharacter } from "$lib/types/character";
    import { capitalize } from "$lib/utils/strings";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { CharacterPermissionsManager } from "$lib/managers/character_permissions_manager.svelte";
    import { CharacterCreationManager } from "$lib/managers/character_creation_manager.svelte";
    import { SUB_RACES } from "$config/character";
    import AbilitiesPurchase from "./abilities_purchase.svelte";
    import SkillsForm from "./skills_form.svelte";
    import Loading from "$components/ui/loading.svelte";
    import AbilitiesReadonly from "./abilities_readonly.svelte";

    interface Props {
        to_edit: PrivateCharacter;
        active?: boolean;
    }

    let { to_edit = $bindable(), active = false }: Props = $props();

    let logged_character: PrivateCharacter | null = $derived(characterManager.getCharacter());
    let character_info: PrivateCharacter = $derived(to_edit);

    // Initialize managers (recreated when character_info changes)
    let permissions_manager: CharacterPermissionsManager | null = $derived(
        logged_character ? new CharacterPermissionsManager(logged_character, character_info) : null
    );

    let creation_manager: CharacterCreationManager | null = $derived(
        logged_character ? new CharacterCreationManager(logged_character, character_info) : null
    );

    let races: string[] = $state([]);
    let sub_races: string[] = $derived.by(() => {
        if (!character_info.race) return [];
        return SUB_RACES[character_info.race];
    });

    let common_abilities: Ability[] = $state([]);
    let race_abilities: Ability[] = $state([]);
    let race_birth_abilities: Ability[] = $state([]);
    let flaws: Ability[] = $state([]);

    let available_race_birth_abilities = $derived(
        race_birth_abilities.filter(
            (ability) =>
                ability.races.includes(character_info.race!) &&
                (ability.sub_races.length === 0 ||
                    (character_info.sub_race &&
                        ability.sub_races.includes(character_info.sub_race)))
        )
    );
    let available_race_abilities = $derived(
        race_abilities.filter(
            (ability) =>
                ability.races.includes(character_info.race!) &&
                (ability.sub_races.length === 0 ||
                    (character_info.sub_race &&
                        ability.sub_races.includes(character_info.sub_race)))
        )
    );
    let available_common_abilities = $derived(
        common_abilities.filter(
            (ability) =>
                (ability.races.length == 0 || ability.races.includes(character_info.race!)) &&
                (ability.sub_races.length === 0 ||
                    (character_info.sub_race &&
                        ability.sub_races.includes(character_info.sub_race)))
        )
    );
    let available_flaws = $derived(
        flaws.filter(
            (ability) => ability.races.length === 0 || ability.races.includes(character_info.race!)
        )
    );

    /**
     * Saves the character data to the backend
     */
    const save = async (type: "draft" | "pending_approval") => {
        if (!creation_manager) throw new Error("");
        try {
            const payload = creation_manager.prepareDataForSave(type);

            const response = await fetch(`/api/characters/${character_info.id}`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const error_data = await response.json();
                throw new Error(error_data.message || "Errore durante il salvataggio");
            }

            const updated_character = await response.json();
            const message =
                type === "draft"
                    ? "Bozza salvata con successo"
                    : "Personaggio inviato per approvazione";
            appStateManager.message = {
                text: message,
                type: "success",
                title: "Operazione riuscita!"
            };

            to_edit = updated_character;
        } catch (e: unknown) {
            appStateManager.message = {
                text: (e as Error).message,
                type: "error",
                title: "Errore"
            };
        }
    };

    const getInfo = async () => {
        try {
            const response = await fetch("/api/info");
            const data = await response.json();

            races = data.races_list;
        } catch (e: unknown) {
            appStateManager.message = { text: (e as Error).message, type: "error" };
        }
    };

    const getAbilities = async () => {
        try {
            const response = await fetch("/api/abilities");
            const data = (await response.json()) as AbilitiesByType;

            common_abilities = data.common;
            race_abilities = data.race;
            race_birth_abilities = data.race_at_birth;
            flaws = data.flaws;
        } catch (e: unknown) {
            appStateManager.message = { text: (e as Error).message, type: "error" };
        }
    };

    // Update abilities lists in creation manager
    $effect(() => {
        if (
            !creation_manager ||
            race_abilities.length === 0 ||
            race_birth_abilities.length === 0 ||
            common_abilities.length === 0 ||
            flaws.length === 0
        )
            return;

        creation_manager.setAbilitiesLists(
            race_abilities,
            race_birth_abilities,
            common_abilities,
            flaws
        );
    });

    $effect(() => {
        if (!active) return;
        getInfo();
        getAbilities();
    });
</script>

{#if !active || !creation_manager || !permissions_manager}
    <Loading />
{:else}
    <Col class="mt-2">
        <Row>
            <Col>
                <h2>Avatar</h2>
                <ImageInput
                    bind:value={to_edit.profile_image}
                    placeholder="https://esempio.com/immagine.jpg" />
                <h2>Thumbnail Avatar</h2>
                <ImageInput
                    bind:value={to_edit.profile_thumbnail}
                    placeholder="https://esempio.com/immagine.jpg" />
            </Col>
            {#if permissions_manager.isSectionVisible("race_selection")}
                <Col>
                    <h2>Razza</h2>
                    <FormGroup floating label="Razza">
                        <Input
                            type="select"
                            bind:value={character_info.race}
                            class="form-select"
                            disabled={!permissions_manager.canModifyField("race")}
                            onchange={() => creation_manager.onRaceChange(character_info.race)}>
                            <option value={null}>Seleziona Razza</option>
                            {#each races as race}
                                <option value={race}>{capitalize(race)}</option>
                            {/each}
                        </Input>
                    </FormGroup>
                    {#if sub_races.length > 0}
                        <FormGroup floating label="Sottorazza">
                            <Input
                                type="select"
                                bind:value={character_info.sub_race}
                                class="form-select"
                                disabled={!permissions_manager.canModifyField("race")}>
                                <option value={null}>Seleziona Sottorazza</option>
                                {#each sub_races as sub_race}
                                    <option value={sub_race}>{capitalize(sub_race)}</option>
                                {/each}
                            </Input>
                        </FormGroup>
                    {/if}
                    <FormGroup floating label="Colore Capelli">
                        <Input
                            type="text"
                            bind:value={to_edit.hair_color}
                            placeholder="Biondo, Castano, Nero..." />
                    </FormGroup>
                    <FormGroup floating label="Colore Occhi">
                        <Input
                            type="text"
                            bind:value={to_edit.eyes_color}
                            placeholder="Azzurri, Verdi, Castani..." />
                    </FormGroup>
                    <FormGroup floating label="Altezza (cm)">
                        <Input
                            type="number"
                            bind:value={to_edit.height}
                            min={0}
                            placeholder="170" />
                    </FormGroup>
                    <FormGroup floating label="Età Reale">
                        <Input
                            type="number"
                            bind:value={to_edit.real_age}
                            min={1}
                            placeholder="25"
                            required />
                    </FormGroup>
                    <FormGroup floating label="Età Apparente">
                        <Input
                            type="number"
                            bind:value={to_edit.apparent_age}
                            min={1}
                            placeholder="25" />
                    </FormGroup>
                </Col>
            {/if}
        </Row>

        {#if permissions_manager.isSectionVisible("skills")}
            <Row class="mt-3">
                <Col>
                    <h2>Caratteristiche</h2>
                    <SkillsForm
                        bind:character_info
                        is_creation={true}
                        max_points={creation_manager.points_breakdown.skills.max}
                        disabled={!permissions_manager.canModifyField("skills")}
                        show_progress={true} />
                </Col>
            </Row>
        {/if}
        {#if permissions_manager.isSectionVisible("abilities")}
            <Row class="mt-3">
                <Col>
                    <h2>Abilità</h2>
                    <Accordion>
                        {#if permissions_manager.canModifyAbilityType("race_birth")}
                            <AccordionItem header="Abilità di nascita">
                                {#if character_info.race && available_race_birth_abilities.length > 0}
                                    <AbilitiesReadonly
                                        abilities={available_race_birth_abilities}
                                        max_height="50dvh" />
                                {:else}
                                    Nessuna abilità disponibile.
                                {/if}
                            </AccordionItem>
                        {/if}

                        {#if permissions_manager.canModifyAbilityType("race_choice")}
                            <AccordionItem header="Abilità di razza a scelta (scegli 1)">
                                {#if character_info.race && available_race_abilities.length > 0}
                                    <AbilitiesPurchase
                                        character={character_info}
                                        mode="single_cost"
                                        available_points={creation_manager.points_breakdown
                                            .race_abilities.available}
                                        max_points={creation_manager.points_breakdown.race_abilities
                                            .max}
                                        show_progress={true}
                                        cost_override={1}
                                        cost_unit=""
                                        max_height="50dvh"
                                        permissions={{
                                            can_add:
                                                permissions_manager.canModifyAbilityType(
                                                    "race_choice"
                                                ),
                                            can_remove:
                                                permissions_manager.canModifyAbilityType(
                                                    "race_choice"
                                                ),
                                            can_upgrade: false,
                                            can_downgrade: false
                                        }}
                                        available_abilities={available_race_abilities}
                                        onchange={(e) => creation_manager.handleAbilityChange(e)} />
                                {:else}
                                    Nessuna abilità disponibile.
                                {/if}
                            </AccordionItem>
                        {/if}

                        {#if permissions_manager.canModifyAbilityType("common")}
                            <AccordionItem header="Abilità comuni a scelta (400 PX)">
                                {#if character_info.race && available_common_abilities.length > 0}
                                    <AbilitiesPurchase
                                        character={character_info}
                                        mode="tiered_cost"
                                        available_points={creation_manager.points_breakdown
                                            .common_abilities.available}
                                        max_points={creation_manager.points_breakdown
                                            .common_abilities.max}
                                        show_progress={true}
                                        max_height="50dvh"
                                        permissions={{
                                            can_add:
                                                permissions_manager.canModifyAbilityType("common"),
                                            can_remove:
                                                permissions_manager.canModifyAbilityType("common"),
                                            can_upgrade:
                                                permissions_manager.canModifyAbilityType("common"),
                                            can_downgrade:
                                                permissions_manager.canModifyAbilityType("common")
                                        }}
                                        available_abilities={available_common_abilities}
                                        onchange={(e) => creation_manager.handleAbilityChange(e)} />
                                {:else}
                                    Nessuna abilità disponibile.
                                {/if}
                            </AccordionItem>
                        {/if}

                        {#if permissions_manager.canModifyAbilityType("flaws")}
                            <AccordionItem header="Sfighe a scelta (minimo 4 punti)">
                                {#if character_info.race && available_flaws.length > 0}
                                    <AbilitiesPurchase
                                        character={character_info}
                                        mode="single_cost"
                                        available_points={creation_manager.points_breakdown.flaws
                                            .available}
                                        max_points={creation_manager.points_breakdown.flaws.max}
                                        spent_points={creation_manager.points_breakdown.flaws.spent}
                                        show_progress={true}
                                        cost_unit=""
                                        max_height="50dvh"
                                        search_placeholder="Cerca sfiga..."
                                        is_minimum_requirement={true}
                                        permissions={{
                                            can_add:
                                                permissions_manager.canModifyAbilityType("flaws"),
                                            can_remove:
                                                permissions_manager.canModifyAbilityType("flaws"),
                                            can_upgrade: false,
                                            can_downgrade: false
                                        }}
                                        available_abilities={available_flaws}
                                        onchange={(e) => creation_manager.handleAbilityChange(e)} />
                                {:else}
                                    Nessuna abilità disponibile.
                                {/if}
                            </AccordionItem>
                        {/if}
                    </Accordion>
                </Col>
            </Row>
        {/if}

        <Row class="mt-3">
            <Col>
                <h2>Background Privato</h2>
                <p class="text-muted">Visibile solo ai master. Solo testo consentito.</p>
                <p class="text-muted">
                    Non sarà possibile modificare questa sezione dopo l'approvazione del
                    personaggio.
                </p>
                <Input
                    type="textarea"
                    rows={8}
                    disabled={!permissions_manager.canModifyField("private_background")}
                    bind:value={character_info.private_background} />
            </Col>
        </Row>

        <Row class="mt-3">
            <Col class="d-flex justify-content-end gap-2">
                <Button color="info" onclick={() => save("draft")}>Salva Bozza</Button>
                <Button color="primary" onclick={() => save("pending_approval")}>
                    Manda in Approvazione
                </Button>
            </Col>
        </Row>
    </Col>
{/if}
