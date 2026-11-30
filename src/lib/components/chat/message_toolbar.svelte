<script lang="ts">
    import { MESSAGE_DELIMITERS } from "$config/message_delimiters";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import type { AbilitiesByType, Ability } from "$lib/types/ability";
    import type { Item, MinimalCharacter, PrivateCharacter } from "$lib/types/character";
    import {
        Button,
        Dropdown,
        DropdownItem,
        DropdownMenu,
        DropdownToggle,
        Icon
    } from "@sveltestrap/sveltestrap";

    interface Props {
        character_abilities: AbilitiesByType;
        all_abilities: AbilitiesByType;
        all_characters: MinimalCharacter[];
        items: Item[];
        message_is_master_note: boolean;
        direction?: "up" | "down" | "left" | "right";
        oninsert?: (start_delimiter: string, end_delimiter: string) => void;
        onabilityselect?: (ability: Ability) => void;
        oncharactersselect?: (characters: MinimalCharacter[]) => void;
        onitemsselect?: (items: Item[]) => void;
    }

    const {
        character_abilities,
        all_abilities,
        all_characters,
        items,
        message_is_master_note,
        direction = "down",
        oninsert,
        onabilityselect,
        oncharactersselect,
        onitemsselect
    }: Props = $props();

    const logged_character: PrivateCharacter | null = $derived(characterManager.getCharacter());
    const is_master: boolean = $derived(logged_character !== null && logged_character.is_master);
    const available_abilities = $derived(
        is_master && message_is_master_note ? all_abilities : character_abilities
    );

    let is_mobile = $state(false);

    interface ToolbarButton {
        id: string;
        label: string;
        tooltip: string;
        start_delimiter: string;
        end_delimiter: string;
        icon: string;
        onclick?: () => Promise<unknown>;
    }

    /**
     * Toolbar buttons configuration
     */
    const toolbar_buttons: ToolbarButton[] = [
        {
            id: "dialogue",
            label: "Inserisci dialogo",
            tooltip: `Inserisci dialogo (${MESSAGE_DELIMITERS.DIALOGUE_START} ${MESSAGE_DELIMITERS.DIALOGUE_END})`,
            start_delimiter: MESSAGE_DELIMITERS.DIALOGUE_START,
            end_delimiter: MESSAGE_DELIMITERS.DIALOGUE_END,
            icon: "chat-dots-fill"
        },
        {
            id: "ability",
            label: "Inserisci abilità",
            tooltip: `Inserisci abilità (${MESSAGE_DELIMITERS.ABILITY_START} ${MESSAGE_DELIMITERS.ABILITY_END})`,
            start_delimiter: MESSAGE_DELIMITERS.ABILITY_START,
            end_delimiter: MESSAGE_DELIMITERS.ABILITY_END,
            icon: "lightning-fill",
            onclick: async () => {
                return modalsManager.openModal<Ability>("select_ability", "xl", {
                    abilities: available_abilities
                });
            }
        },
        {
            id: "item",
            label: "Inserisci oggetto",
            tooltip: `Inserisci oggetto (${MESSAGE_DELIMITERS.ITEM_START} ${MESSAGE_DELIMITERS.ITEM_END})`,
            start_delimiter: MESSAGE_DELIMITERS.ITEM_START,
            end_delimiter: MESSAGE_DELIMITERS.ITEM_END,
            icon: "backpack-fill",
            onclick: async () => {
                return modalsManager.openModal<Ability>("select_items", "xl", {
                    items
                });
            }
        },
        {
            id: "mention",
            label: "Inserisci menzione",
            tooltip: `Inserisci menzione (${MESSAGE_DELIMITERS.MENTION_START} ${MESSAGE_DELIMITERS.MENTION_END})`,
            start_delimiter: MESSAGE_DELIMITERS.MENTION_START,
            end_delimiter: MESSAGE_DELIMITERS.MENTION_END,
            icon: "person-fill-add",
            onclick: async () => {
                return modalsManager.openModal<Ability>("select_characters", "md", {
                    characters: all_characters
                });
            }
        },
        {
            id: "free-tag",
            label: "Inserisci tag libero",
            tooltip: `Inserisci tag libero (${MESSAGE_DELIMITERS.FREE_TAG_START} ${MESSAGE_DELIMITERS.FREE_TAG_END})`,
            start_delimiter: MESSAGE_DELIMITERS.FREE_TAG_START,
            end_delimiter: MESSAGE_DELIMITERS.FREE_TAG_END,
            icon: "tag-fill"
        }
    ];

    /**
     * Handles button click
     */
    const handleButtonClick = async (button: ToolbarButton) => {
        switch (button.id) {
            case "ability":
                if (!button.onclick) break;
                const ability = (await button.onclick()) as Ability;
                onabilityselect?.(ability);
                return;
            case "mention":
                if (!button.onclick) break;
                const characters = (await button.onclick()) as MinimalCharacter[];
                oncharactersselect?.(characters);
                return;
            case "item":
                if (!button.onclick) break;
                if (message_is_master_note) break;
                const items_selected = (await button.onclick()) as Item[];
                onitemsselect?.(items_selected);
                return;
        }

        oninsert?.(button.start_delimiter, button.end_delimiter);
    };

    $effect(() => {
        const handleResize = () => {
            is_mobile = window.innerWidth <= 768;
        };

        window.addEventListener("resize", handleResize);
        handleResize();

        return () => {
            window.removeEventListener("resize", handleResize);
        };
    });
</script>

<div class="message-form-toolbar {direction}">
    {#if !is_mobile}
        <Dropdown size="sm" {direction}>
            <DropdownToggle color="primary" caret><Icon name="tools" /></DropdownToggle>
            <DropdownMenu>
                {#each toolbar_buttons as button}
                    <DropdownItem
                        color="secondary"
                        data-testid="btn-{button.id}"
                        title={button.tooltip}
                        aria-label={button.tooltip}
                        onclick={() => handleButtonClick(button)}>
                        <Icon name={button.icon} />&nbsp;
                        {button.label}
                    </DropdownItem>
                {/each}
            </DropdownMenu>
        </Dropdown>
    {:else}
        <div class="mobile-toolbar">
            {#each toolbar_buttons as button}
                <Button
                    color="primary"
                    data-testid="btn-{button.id}"
                    title={button.tooltip}
                    aria-label={button.tooltip}
                    onclick={() => handleButtonClick(button)}>
                    <Icon name={button.icon} />
                </Button>
            {/each}
        </div>
    {/if}
</div>

<style>
    .message-form-toolbar.up :global(.dropdown-menu) {
        position: fixed !important;
        inset: unset !important;
        transform: translate(0, calc(-100% - 33px)) !important;
    }

    .mobile-toolbar {
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 0.5rem;
    }

    .mobile-toolbar > :global(button) {
        flex: 1;
    }

    @media (max-width: 768px) {
        .message-form-toolbar {
            display: block;
        }
    }
</style>
