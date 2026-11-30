<script lang="ts">
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import type { PrivateCharacter, PublicCharacter } from "$lib/types/character";
    import {
        ROLE_ADMIN,
        ROLE_MASTER,
        STATUS_APPROVED,
        STATUS_DRAFT,
        STATUS_PENDING_APPROVAL
    } from "$lib/types/character";
    import { Icon, TabContent, TabPane, Tooltip, Button } from "@sveltestrap/sveltestrap";
    import CharacterCreation from "./character_creation.svelte";
    import CharacterEdit from "./character_edit.svelte";
    import Loading from "$components/ui/loading.svelte";
    import Appearance from "./appearance.svelte";
    import Characteristics from "./characteristics.svelte";
    import { untrack } from "svelte";
    import PrivateSection from "./private_section.svelte";
    import { appStateManager } from "$lib/managers/app_state_manager.svelte";

    interface Props {
        character?: PrivateCharacter | PublicCharacter;
        character_id?: number;
    }

    let { character, character_id }: Props = $props();
    let logged_character: PrivateCharacter | null = $derived(characterManager.getCharacter());
    let is_owner: boolean = $derived.by(() => {
        if (!logged_character) return false;
        if (!character && character_id !== undefined) return logged_character.id === character_id;
        else if (character !== undefined && character_id === undefined)
            return logged_character.id === character.id;
        else if (character === undefined && character_id === undefined) return true;

        return false;
    });
    let is_private: boolean = $derived(
        character !== undefined && "private_background" in character
    );
    let is_approved: boolean = $derived(
        character !== undefined && character !== null && character.status === STATUS_APPROVED
    );
    let is_draft: boolean = $derived(character !== undefined && character.status === STATUS_DRAFT);
    let is_pending_approval: boolean = $derived(
        character !== undefined && character.status === STATUS_PENDING_APPROVAL
    );

    const is_master_or_admin: boolean = $derived(
        logged_character !== null &&
            (logged_character.role === ROLE_MASTER || logged_character.role === ROLE_ADMIN)
    );

    let user_selected_tab: boolean = $state(false);
    let active_tab: string = $state("appearance");

    /**
     * Determines what tab should be active based on character state
     * Only applies automatic logic if user hasn't manually selected a tab
     */
    $effect(() => {
        // Don't override user's manual tab selection
        if (user_selected_tab) return;

        if (!character) return;
        if (!is_owner || !character) {
            active_tab = "appearance";
            return;
        }
        if (character.status === STATUS_DRAFT) {
            active_tab = "edit";
            return;
        }

        active_tab = "appearance";
    });
    /**
     * Determines if the edit tab should be visible
     * - Show for draft (owner or master/admin)
     * - Show for approved (owner or master/admin)
     * - DO NOT show for pending_approval
     */
    let show_edit_tab = $derived.by(() => {
        if (!logged_character || !character) return false;
        if (!is_private) return false;

        // Never show for pending_approval
        if (is_pending_approval) {
            return false;
        }

        // Draft: admin/master or owner can edit
        if (is_draft) {
            return is_owner || is_master_or_admin;
        }

        // Approved: owner or master/admin can edit
        if (is_approved) {
            return is_owner || is_master_or_admin;
        }

        return false;
    });

    /**
     * Determines if readonly tabs (Aspetto, Caratteristiche) should be visible
     */
    let show_readonly_tabs = $derived.by(() => {
        if (!logged_character || !character) return false;
        if (!is_private) return true; // Public characters always show these tabs

        // Draft: only admin/master see these tabs
        if (is_draft && is_owner) {
            return is_master_or_admin;
        }

        // Not draft: always show
        return true;
    });

    /**
     * Get character from id
     */
    const getCharacterFromId = async (character_id: number) => {
        try {
            const response = await fetch(`/api/characters/${character_id}`, {
                credentials: "include"
            });

            if (!response.ok) {
                appStateManager.message = {
                    type: "error",
                    title: "Errore",
                    text: "Non è stato possibile trovare il personaggio"
                };
            }

            const resp_body = await response.json();
            if (logged_character?.is_master || resp_body.id === logged_character?.id) {
                character = resp_body as PrivateCharacter;
                return;
            }

            character = resp_body as PublicCharacter;
        } catch (e: unknown) {
            appStateManager.message = {
                type: "error",
                text: (e as Error).message,
                title: "Errore"
            };
        }
    };

    $effect(() => {
        console.log(is_owner);

        if (!is_owner) return;
        untrack(() => (character = logged_character as PrivateCharacter));
    });

    /**
     * Reset user tab selection when character changes
     */
    $effect(() => {
        character; // track character changes
        user_selected_tab = false;
    });

    /**
     * Get character from db
     */
    $effect(() => {
        if (character === undefined && character_id !== undefined) getCharacterFromId(character_id);
    });
</script>

{#if !character || !logged_character}
    <Loading />
{:else}
    <div class="d-flex align-items-center justify-content-between mb-3">
        <h1 class="mb-0">
            {character?.name}
            {#if is_owner || is_private}
                <Icon name={is_approved ? "patch-check" : "patch-question"} id="approved-icon" />
                <Tooltip placement="right" target="approved-icon" theme="light">
                    {is_approved ? "Approvato" : is_draft ? "Bozza" : "Da approvare"}
                </Tooltip>
            {/if}
        </h1>
    </div>
    {#key active_tab}
        <TabContent
            on:tab={(e) => {
                active_tab = e.detail;
                user_selected_tab = true;
            }}>
            {#if show_readonly_tabs}
                <TabPane tabId="appearance" tab="Aspetto" active={active_tab === "appearance"}>
                    <Appearance {character} />
                </TabPane>
                <TabPane
                    tabId="characteristics"
                    tab="Caratteristiche"
                    active={active_tab === "characteristics"}>
                    <Characteristics {character} active={active_tab === "characteristics"} />
                </TabPane>
            {/if}
            {#if (is_owner || is_master_or_admin) && is_private}
                <TabPane
                    tabId="private_section"
                    tab="Sezione Privata"
                    active={active_tab === "private_section"}>
                    <PrivateSection character={character as PrivateCharacter} />
                </TabPane>
            {/if}
            {#if show_edit_tab}
                <TabPane tabId="edit" tab="Modifica" active={active_tab === "edit"}>
                    {#if is_draft}
                        <CharacterCreation
                            bind:to_edit={character as PrivateCharacter}
                            active={active_tab === "edit"} />
                    {:else if is_approved}
                        <CharacterEdit
                            bind:to_edit={character as PrivateCharacter}
                            active={active_tab === "edit"} />
                    {/if}
                </TabPane>
            {/if}
        </TabContent>
    {/key}
{/if}
