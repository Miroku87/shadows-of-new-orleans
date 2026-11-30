<script lang="ts">
    import {
        Accordion,
        AccordionItem,
        Button,
        ModalBody,
        ModalFooter,
        ModalHeader
    } from "@sveltestrap/sveltestrap";
    import type { ModalContext } from "$lib/types/view";
    import { SKILL_ABBREVIATIONS } from "$lib/utils/skills";
    import type { AbilitiesByType, Ability } from "$lib/types/ability";
    import AbilitiesReadonly from "$components/character_sheet/abilities_readonly.svelte";

    interface Props {
        abilities: AbilitiesByType;
        modal_context: ModalContext<Ability>;
    }

    const { abilities, modal_context }: Props = $props();
    let selected_ability: Ability | null = $state(null);

    const createStatSpecificAbilities = (abilities: Ability[]): Ability[] => {
        let new_abilities: Ability[] = [];

        abilities.forEach((a) => {
            if (!a.skills_modified || a.skills_modified.length <= 1) {
                new_abilities.push(a);
                return;
            }

            a.skills_modified.forEach((s: string) => {
                new_abilities.push({
                    ...a,
                    name: `${a.name} (${SKILL_ABBREVIATIONS[s]})`,
                    skills_modified: [s]
                });
            });
        });

        return new_abilities;
    };

    const handleConfirm = () => {
        if (!selected_ability) return;
        modal_context.resolve(selected_ability);
    };

    const handleCancel = () => {
        modal_context.reject();
    };

    const onAbilitySelected = (ability: Ability) => {
        selected_ability = ability;
    };

    const onAccordionToggle = () => {
        selected_ability = null;
    };

    let race_at_birth = $derived(
        createStatSpecificAbilities(abilities.race_at_birth.filter((a) => a.use_type === "active"))
    );
    let race = $derived(
        createStatSpecificAbilities(abilities.race.filter((a) => a.use_type === "active"))
    );
    let common = $derived(
        createStatSpecificAbilities(abilities.common.filter((a) => a.use_type === "active"))
    );
</script>

<ModalHeader toggle={handleCancel}>Scegli un'abilità attiva</ModalHeader>

<ModalBody>
    <Accordion on:toggle={onAccordionToggle}>
        <AccordionItem header="Abilità di razza">
            {#if race.length > 0}
                <AbilitiesReadonly
                    abilities={race}
                    already_selected={false}
                    onselected={onAbilitySelected}
                    max_height="50dvh" />
            {:else}
                Nessuna abilità attiva disponibile.
            {/if}
        </AccordionItem>
        <AccordionItem header="Abilità comuni">
            {#if common.length > 0}
                <AbilitiesReadonly
                    abilities={common}
                    already_selected={false}
                    onselected={onAbilitySelected}
                    max_height="50dvh" />
            {:else}
                Nessuna abilità attiva disponibile.
            {/if}
        </AccordionItem>
    </Accordion>
</ModalBody>

<ModalFooter>
    <Button color="secondary" onclick={handleCancel}>Annulla</Button>
    <Button color="primary" onclick={handleConfirm} disabled={selected_ability === null}>
        Conferma
    </Button>
</ModalFooter>
