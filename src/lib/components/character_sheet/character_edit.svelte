<script lang="ts">
    import {
        Accordion,
        AccordionItem,
        Alert,
        Button,
        Col,
        Collapse,
        FormGroup,
        Input,
        Row
    } from "@sveltestrap/sveltestrap";
    import ImageInput from "$components/form/image_input.svelte";
    import QuillEditor from "$components/form/quill_editor.svelte";
    import { appStateManager } from "$lib/managers/app_state_manager.svelte";
    import type { AbilitiesByType, Ability } from "$lib/types/ability";
    import type { PrivateCharacter } from "$lib/types/character";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { CharacterPermissionsManager } from "$lib/managers/character_permissions_manager.svelte";
    import { CharacterEditManager } from "$lib/managers/character_edit_manager.svelte";
    import AbilitiesPurchase from "./abilities_purchase.svelte";
    import SkillsForm from "./skills_form.svelte";
    import SkillBonusesForm from "./skill_bonuses_form.svelte";
    import ProgressBar from "$components/ui/progress_bar.svelte";
    import { formatDate } from "$lib/utils/dates";
    import Loading from "$components/ui/loading.svelte";
    import PublicBackgroundInstructions from "./public_background_instructions.svelte";
    import { SUB_RACES } from "$config/character";
    import { capitalize } from "$lib/utils/strings";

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

    let edit_manager: CharacterEditManager | null = $derived(
        logged_character ? new CharacterEditManager(logged_character, character_info) : null
    );

    let common_abilities: Ability[] = $state([]);
    let race_abilities: Ability[] = $state([]);
    let flaws: Ability[] = $state([]);

    let available_common_abilities = $derived(
        common_abilities.filter(
            (ability) =>
                (ability.races.length == 0 || ability.races.includes(character_info.race!)) &&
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

    let available_flaws = $derived(
        flaws.filter(
            (ability) =>
                (ability.races.length == 0 || ability.races.includes(character_info.race!)) &&
                (ability.sub_races.length === 0 ||
                    (character_info.sub_race &&
                        ability.sub_races.includes(character_info.sub_race)))
        )
    );

    let public_bg_info_visible = $state(false);

    // Computed sub_races available based on selected race
    let available_sub_races = $derived.by(() => {
        if (!edit_manager) return [];
        return SUB_RACES[edit_manager.character.race || ""] || [];
    });

    /**
     * Handles race change and resets sub_race if incompatible
     */
    const handleRaceChange = () => {
        if (!edit_manager) return;
        const current_sub_race = edit_manager.character.sub_race;
        if (current_sub_race && !available_sub_races.includes(current_sub_race)) {
            edit_manager.character.sub_race = null;
        }
    };

    /**
     * Saves the character data to the backend
     */
    const save = async () => {
        if (!edit_manager) throw new Error("");
        try {
            const payload = edit_manager.prepareDataForSave();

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
            appStateManager.message = {
                text: "Modifiche salvate con successo",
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

    const getAbilities = async () => {
        try {
            const response = await fetch("/api/abilities");
            const data = (await response.json()) as AbilitiesByType;

            common_abilities = data.common;
            race_abilities = data.race;
            flaws = data.flaws;
        } catch (e: unknown) {
            appStateManager.message = { text: (e as Error).message, type: "error" };
        }
    };

    // Update abilities lists in edit manager
    $effect(() => {
        if (
            !edit_manager ||
            common_abilities.length === 0 ||
            race_abilities.length === 0 ||
            flaws.length === 0
        )
            return;

        edit_manager.setCommonAbilitiesList(common_abilities);
        edit_manager.setRaceAbilitiesList(race_abilities);
        edit_manager.setFlawsList(flaws);
    });

    $effect(() => {
        if (!active) return;
        getAbilities();
    });
</script>

{#if !active || !edit_manager || !permissions_manager}
    <Loading />
{:else}
    <Col class="mt-2">
        <Row class="mt-3">
            <Col>
                <h2>Avatar</h2>
                <ImageInput
                    bind:value={edit_manager.character.profile_image}
                    placeholder="https://esempio.com/immagine.jpg" />
            </Col>
            <Col>
                <h2>Anteprima Avatar</h2>
                <ImageInput
                    bind:value={edit_manager.character.profile_thumbnail}
                    placeholder="https://esempio.com/immagine.jpg" />
            </Col>
        </Row>

        <Row class="mt-3">
            <Col md="6">
                <FormGroup floating label="Colore Capelli">
                    <Input
                        type="text"
                        bind:value={edit_manager.character.hair_color}
                        placeholder="Biondo, Castano, Nero..." />
                </FormGroup>
            </Col>
            <Col md="6">
                <FormGroup floating label="Colore Occhi">
                    <Input
                        type="text"
                        bind:value={edit_manager.character.eyes_color}
                        placeholder="Azzurri, Verdi, Castani..." />
                </FormGroup>
            </Col>
        </Row>

        <Row class="mt-3">
            <Col md="6">
                <FormGroup floating label="Altezza (cm)">
                    <Input
                        type="number"
                        bind:value={edit_manager.character.height}
                        min={0}
                        placeholder="170" />
                </FormGroup>
            </Col>
            <Col md="6">
                <FormGroup floating label="Età Reale">
                    <Input
                        type="number"
                        bind:value={edit_manager.character.real_age}
                        min={1}
                        placeholder="25"
                        required />
                </FormGroup>
            </Col>
        </Row>

        <Row class="mt-3">
            <Col md="6">
                <FormGroup floating label="Età Apparente">
                    <Input
                        type="number"
                        bind:value={edit_manager.character.apparent_age}
                        min={1}
                        placeholder="25" />
                </FormGroup>
            </Col>
        </Row>

        {#if permissions_manager.isSectionVisible("skill_bonuses")}
            <Row class="mt-3">
                <Col>
                    <h2>Bonus Caratteristiche</h2>
                    <p class="text-muted">
                        Modifiche temporanee o permanenti alle caratteristiche.
                        Possono essere valori negativi.
                    </p>
                    <SkillBonusesForm
                        bind:character_info={edit_manager.character}
                        disabled={!permissions_manager.canModifyField("skill_bonuses")} />
                </Col>
            </Row>
        {/if}

        <Row>
            <Col>
                <h2>Background Pubblico</h2>
                <p class="text-muted">
                    Visibile a tutti. HTML+CSS consentito.
                    <button
                        type="button"
                        class="btn btn-link p-0 ms-2"
                        onclick={() => (public_bg_info_visible = !public_bg_info_visible)}>
                        Maggiori informazioni
                    </button>
                    {public_bg_info_visible ? "▲" : "▼"}
                </p>
                <Collapse isOpen={public_bg_info_visible}>
                    <PublicBackgroundInstructions />
                </Collapse>
                <Input
                    type="textarea"
                    rows={8}
                    bind:value={edit_manager.character.public_background} />
            </Col>
        </Row>

        <!-- Cooldown Alert -->
        {#if !permissions_manager.isMaster && edit_manager.cooldown_info.is_active && edit_manager.cooldown_info.next_available_date}
            <Row class="mt-3">
                <Col>
                    <Alert color="warning">
                        Potrai modificare le caratteristiche e le abilità tra
                        <strong>{edit_manager.cooldown_info.days_remaining} giorni</strong>
                        , dal
                        <strong>
                            {formatDate(edit_manager.cooldown_info.next_available_date)}
                        </strong>
                        .
                    </Alert>
                </Col>
            </Row>
        {:else}
            <!-- Experience Progress Bar -->
            <Row class="mt-3">
                <Col>
                    <h3>Esperienza Disponibile</h3>
                    <div class="d-flex align-items-center gap-2">
                        <div class="flex-grow-1">
                            <ProgressBar
                                value={edit_manager.points_breakdown.experience.available}
                                max={edit_manager.points_breakdown.experience.total || 0}
                                label_type="value-max"
                                color={edit_manager.current_purchase &&
                                !permissions_manager.isMaster
                                    ? "danger"
                                    : undefined} />
                        </div>
                        {#if !permissions_manager.isMaster}
                            <Button
                                color="warning"
                                size="sm"
                                disabled={edit_manager.current_purchase === null}
                                onclick={() => edit_manager.resetPurchase()}>
                                Reset Acquisto
                            </Button>
                        {/if}
                    </div>
                </Col>
            </Row>

            <!-- Purchase Limitation Alert -->
            {#if !permissions_manager.isMaster && edit_manager.points_breakdown.experience.total > 0}
                <Row class="mt-3">
                    <Col>
                        <Alert color="info">
                            <strong>Limitazione Acquisti:</strong>
                            Puoi fare un solo acquisto tra:
                            <ul class="mb-0 mt-2">
                                <li>1 aumento di caratteristica</li>
                                <li>1 nuova abilità di razza</li>
                                <li>1 nuova abilità comune</li>
                                <li>1 potenziamento di abilità comune esistente</li>
                            </ul>
                            {#if edit_manager.current_purchase}
                                <div class="mt-2">
                                    <strong>Acquisto corrente:</strong>
                                    {#if edit_manager.current_purchase.type === "stat_increase"}
                                        Aumento caratteristica ({edit_manager.current_purchase
                                            .skill_name})
                                    {:else if edit_manager.current_purchase.type === "race_ability"}
                                        Nuova abilità di razza ({edit_manager.current_purchase
                                            .ability_name})
                                    {:else if edit_manager.current_purchase.type === "common_ability_new"}
                                        Nuova abilità comune ({edit_manager.current_purchase
                                            .ability_name})
                                    {:else if edit_manager.current_purchase.type === "common_ability_upgrade"}
                                        Potenziamento abilità ({edit_manager.current_purchase
                                            .ability_name})
                                    {/if}
                                    - Costo: {edit_manager.current_purchase.cost} XP
                                </div>
                            {/if}
                        </Alert>
                    </Col>
                </Row>
            {/if}

            {#if permissions_manager.isSectionVisible("skills")}
                <Row class="mt-3">
                    <Col>
                        <h2>Caratteristiche</h2>
                        {#if permissions_manager.cooldown_info.is_active && !permissions_manager.isMaster}
                            <p class="text-muted">
                                Le caratteristiche sono disabilitate durante il periodo di cooldown.
                            </p>
                        {/if}
                        <SkillsForm
                            character_info={edit_manager.current_character}
                            is_creation={false}
                            max_points={permissions_manager.isMaster
                                ? Infinity
                                : edit_manager.points_breakdown.experience.available}
                            disabled={!permissions_manager.canModifyWithExperience() ||
                                (!permissions_manager.isMaster &&
                                    edit_manager.current_purchase !== null)}
                            show_progress={false}
                            enable_decrease={permissions_manager.isMaster}
                            onchange={(
                                skill: keyof import("$lib/types/character").SkillsSet,
                                value: number
                            ) => edit_manager.handleSkillChange(skill, value)} />
                    </Col>
                </Row>
            {/if}

            {#if permissions_manager.isSectionVisible("abilities")}
                <Row class="mt-3">
                    <Col>
                        <h2>Abilità</h2>
                        {#if permissions_manager.cooldown_info.is_active && !permissions_manager.isMaster}
                            <p class="text-muted">
                                Le abilità sono disabilitate durante il periodo di cooldown.
                            </p>
                        {/if}
                        <Accordion>
                            {#if permissions_manager.canModifyAbilityType("race_choice")}
                                <AccordionItem header="Abilità di razza">
                                    {#if character_info.race && available_race_abilities.length > 0}
                                        {#key edit_manager.reset_counter}
                                            <AbilitiesPurchase
                                                character={edit_manager.current_character}
                                                mode="single_cost"
                                                available_points={permissions_manager.isMaster
                                                    ? Infinity
                                                    : edit_manager.points_breakdown.experience
                                                          .available}
                                                max_points={edit_manager.points_breakdown.experience
                                                    .total}
                                                show_progress={false}
                                                cost_override={50}
                                                cost_unit="XP"
                                                max_height="50dvh"
                                                permissions={{
                                                    can_add:
                                                        permissions_manager.canModifyWithExperience() &&
                                                        (permissions_manager.isMaster ||
                                                            edit_manager.current_purchase === null),
                                                    can_remove: permissions_manager.isMaster
                                                        ? true
                                                        : (ability) =>
                                                              edit_manager.canPlayerRemoveAbility(
                                                                  ability.id
                                                              ),
                                                    can_upgrade: false,
                                                    can_downgrade: false
                                                }}
                                                available_abilities={available_race_abilities}
                                                onchange={(e) =>
                                                    edit_manager.handleAbilityChange(e)} />
                                        {/key}
                                    {:else}
                                        Nessuna abilità disponibile.
                                    {/if}
                                </AccordionItem>
                            {/if}

                            <AccordionItem header="Abilità comuni">
                                {#if character_info.race && available_common_abilities.length > 0}
                                    {#key edit_manager.reset_counter}
                                        <AbilitiesPurchase
                                            character={edit_manager.current_character}
                                            mode="tiered_cost"
                                            available_points={permissions_manager.isMaster
                                                ? Infinity
                                                : edit_manager.points_breakdown.experience
                                                      .available}
                                            max_points={edit_manager.points_breakdown.experience
                                                .total}
                                            show_progress={false}
                                            max_height="50dvh"
                                            permissions={{
                                                can_add:
                                                    permissions_manager.canModifyWithExperience() &&
                                                    (permissions_manager.isMaster ||
                                                        edit_manager.current_purchase === null),
                                                can_remove: permissions_manager.isMaster
                                                    ? true
                                                    : (ability) =>
                                                          edit_manager.canPlayerRemoveAbility(
                                                              ability.id
                                                          ),
                                                can_upgrade:
                                                    permissions_manager.canModifyWithExperience() &&
                                                    (permissions_manager.isMaster ||
                                                        edit_manager.current_purchase === null),
                                                can_downgrade: permissions_manager.isMaster
                                                    ? true
                                                    : (ability) =>
                                                          edit_manager.canPlayerDowngradeAbility(
                                                              ability.id
                                                          )
                                            }}
                                            available_abilities={available_common_abilities}
                                            onchange={(e) => edit_manager.handleAbilityChange(e)} />
                                    {/key}
                                {:else}
                                    Nessuna abilità disponibile.
                                {/if}
                            </AccordionItem>

                            {#if permissions_manager.canModifyAbilityType("flaws")}
                                <AccordionItem header="Sfighe">
                                    {#if character_info.race && available_flaws.length > 0}
                                        {#key edit_manager.reset_counter}
                                            <AbilitiesPurchase
                                                character={edit_manager.current_character}
                                                mode="single_cost"
                                                available_points={Infinity}
                                                max_points={Infinity}
                                                show_progress={false}
                                                cost_override={1}
                                                cost_unit=""
                                                max_height="50dvh"
                                                permissions={{
                                                    can_add: permissions_manager.isMaster,
                                                    can_remove: permissions_manager.isMaster,
                                                    can_upgrade: false,
                                                    can_downgrade: false
                                                }}
                                                available_abilities={available_flaws}
                                                onchange={(e) =>
                                                    edit_manager.handleAbilityChange(e)} />
                                        {/key}
                                    {:else}
                                        Nessuna abilità disponibile.
                                    {/if}
                                </AccordionItem>
                            {/if}
                        </Accordion>
                    </Col>
                </Row>
            {/if}
        {/if}

        {#if permissions_manager.isSectionVisible("master_section")}
            <Row class="mt-4">
                <Col>
                    <h2 class="text-warning">Sezione Master/Admin</h2>
                    <hr />
                </Col>
            </Row>

            <Row class="mt-4">
                <Col>
                    <h3>Info PG</h3>
                </Col>
            </Row>

            <Row class="mt-3">
                <Col md="12">
                    <FormGroup floating label="Nome Personaggio">
                        <Input type="text" bind:value={edit_manager.character.name} />
                    </FormGroup>
                </Col>
            </Row>

            <Row class="mt-3">
                <Col md="6">
                    <FormGroup floating label="Esperienza">
                        <Input
                            type="number"
                            bind:value={edit_manager.character.experience}
                            min={0} />
                    </FormGroup>
                </Col>
                <Col md="6">
                    {#if permissions_manager.isAdmin}
                        <FormGroup floating label="Ruolo">
                            <Input
                                type="select"
                                bind:value={edit_manager.character.role}
                                class="form-select">
                                <option value="player">Player</option>
                                <option value="master">Master</option>
                                <option value="admin">Admin</option>
                            </Input>
                        </FormGroup>
                    {/if}
                </Col>
            </Row>

            {#if permissions_manager.canModifyField("race")}
                <Row class="mt-3">
                    <Col md="6">
                        <FormGroup floating label="Razza">
                            <Input
                                type="select"
                                bind:value={edit_manager.character.race}
                                onchange={handleRaceChange}
                                class="form-select">
                                <option value="umano">Umano</option>
                                <option value="vampiro">Vampiro</option>
                                <option value="shifter">Shifter</option>
                                <option value="gifted">Gifted</option>
                            </Input>
                        </FormGroup>
                    </Col>
                    <Col md="6">
                        {#if permissions_manager.canModifyField("sub_race") && available_sub_races.length > 0}
                            <FormGroup floating label="Sotto-razza">
                                <Input
                                    type="select"
                                    bind:value={edit_manager.character.sub_race}
                                    class="form-select">
                                    <option
                                        value={null}
                                        selected={edit_manager.character.sub_race === null}>
                                        Nessuna
                                    </option>
                                    {#each available_sub_races as sub_race}
                                        <option value={sub_race}>{capitalize(sub_race)}</option>
                                    {/each}
                                </Input>
                            </FormGroup>
                        {/if}
                    </Col>
                </Row>
            {/if}

            <Row class="mt-3">
                <Col md="6">
                    <h3>Note Pubbliche</h3>
                    <QuillEditor
                        bind:value={edit_manager.character.public_master_notes}
                        placeholder="Note visibili al giocatore..."
                        min_height="200px" />
                </Col>
                <Col md="6">
                    <h3>Note Private</h3>
                    <QuillEditor
                        bind:value={edit_manager.character.private_master_notes}
                        placeholder="Note visibili solo ai master..."
                        min_height="200px" />
                </Col>
            </Row>
        {/if}
        <Row class="mt-3">
            <Col class="d-flex justify-content-end gap-2">
                <Button color="primary" onclick={() => save()}>Salva Modifiche</Button>
            </Col>
        </Row>
    </Col>
{/if}
