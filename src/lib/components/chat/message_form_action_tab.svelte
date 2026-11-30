<script lang="ts">
    import { Input, FormGroup, Label, Row, Col, Button } from "@sveltestrap/sveltestrap";
    import { MESSAGE_TYPE, type MessageType, type SendMessageFormData } from "$lib/types/chat";
    import { ROLE_ADMIN, ROLE_MASTER, type MinimalCharacter } from "$lib/types/character";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import MessageToolbar from "./message_toolbar.svelte";
    import { settingsManager } from "$lib/managers/settings_manager.svelte";
    import {
        ACTION_FORM_LAYOUT_COMPACT,
        SSE_WRITING_STATUS_DEBOUNCE_MS
    } from "$config/chat_client";
    import InputAutocomplete from "$components/ui/input_autocomplete.svelte";
    import type { AbilitiesByType, Ability } from "$lib/types/ability";
    import type { Location } from "$lib/types/locations";
    import { MESSAGE_DELIMITERS } from "$config/message_delimiters";

    interface Props {
        location: Location;
        message: string;
        character_tag: string;
        message_tag: string;
        max_message_length: number;
        characters_in_location: MinimalCharacter[];
        all_characters: MinimalCharacter[];
        all_abilities: AbilitiesByType;
        whisper_recipients?: MinimalCharacter[];
        onmessagesubmit: (data: SendMessageFormData) => Promise<void>;
    }

    let {
        location,
        message,
        max_message_length,
        characters_in_location,
        all_characters,
        all_abilities,
        character_tag = $bindable(),
        message_tag = $bindable(),
        whisper_recipients = $bindable([]),
        onmessagesubmit
    }: Props = $props();

    let logged_character = $derived(characterManager.getCharacter());
    let textarea_element: HTMLTextAreaElement | undefined = $state();
    let real_message = $derived(message.replace(/^\s+|\s+$/g, ""));
    let toolbar_open_direction: "up" | "down" = $derived(
        settingsManager.getSettings().chat_layout === ACTION_FORM_LAYOUT_COMPACT ? "up" : "down"
    );

    let is_submitting = $state(false);
    let message_type = $state<MessageType>(MESSAGE_TYPE.PUBLIC);
    let previous_message = $state("");
    let previous_recipients_count = $state(0);

    // Writing status (not reactive to avoid effect loops)
    let writing_status_timeout: ReturnType<typeof setTimeout> | undefined;
    let is_writing = false;

    /**
     * Checks if character count exceeds limit
     */
    const is_over_limit = $derived(message.length > max_message_length);

    /**
     * Gets CSS class for character count display
     */
    const char_count_class = $derived.by(() => {
        if (is_over_limit) {
            return "character-count text-danger";
        } else if (real_message.length > max_message_length * 0.9) {
            return "character-count text-warning";
        }
        return "character-count text-muted";
    });

    /**
     * Checks if submit button should be enabled
     */
    const can_submit = $derived.by(() => {
        if (is_submitting) return false;

        // Check if message exceeds max length
        if (message.length > max_message_length) return false;

        return message.trim().length > 0;
    });

    /**
     * Available message types for selector
     */
    const message_types = $derived.by(() => {
        const types = [
            { value: MESSAGE_TYPE.PUBLIC, label: "Pubblica" },
            { value: MESSAGE_TYPE.WHISPER, label: "Sussurro" },
            { value: MESSAGE_TYPE.OFFGAME_NOTE, label: "Nota Fuori Gioco" }
        ];

        // Add master_note only for master/admin
        if (logged_character?.role === ROLE_MASTER || logged_character?.role === ROLE_ADMIN) {
            types.push({ value: MESSAGE_TYPE.MASTER_NOTE, label: "Nota Master" });
        }

        return types;
    });

    /**
     * Handles form submission - calls parent callback
     */
    const handleSubmit = async () => {
        if (!can_submit) return;
        is_submitting = true;

        // Stop writing status before submitting
        if (writing_status_timeout) {
            clearTimeout(writing_status_timeout);
        }
        if (is_writing) {
            is_writing = false;
            sendWritingStatus(false);
        }

        const form_data: SendMessageFormData = {
            message_type,
            message: message.trim(),
            character_tag: character_tag.trim(),
            message_tag: message_tag.trim(),
            whisper_recipients: whisper_recipients.map((c) => c.id),
            is_master_group_whisper: whisper_recipients.find((r) => r.id === 0) !== undefined,
            dice_rolls: []
        };

        try {
            await onmessagesubmit(form_data);

            // Clear local state on success and reset the action type to public
            whisper_recipients = [];
            message = "";
            character_tag = "";
            message_tag = "";
            message_type = MESSAGE_TYPE.PUBLIC;
        } catch (error) {
            console.error("Error submitting message:", JSON.stringify(error, null, 5));
        } finally {
            is_submitting = false;
        }
    };

    /**
     * Inserts delimiters at cursor position in textarea
     */
    const insertDelimiters = (start_delimiter: string, end_delimiter: string) => {
        if (!textarea_element) return;

        const start = textarea_element.selectionStart;
        const end = textarea_element.selectionEnd;
        const text = message;

        const before = text.substring(0, start);
        const selected = text.substring(start, end);
        const after = text.substring(end);

        const new_text = before + start_delimiter + selected + end_delimiter + after;
        message = new_text;

        // Set cursor position after delimiters
        setTimeout(() => {
            if (textarea_element) {
                const new_position = start + start_delimiter.length + selected.length;
                textarea_element.focus();
                textarea_element.setSelectionRange(new_position, new_position);
            }
        }, 0);
    };

    /**
     * Handles toolbar delimiter insertion
     */
    const handleToolbarInsert = (start_delimiter: string, end_delimiter: string) => {
        insertDelimiters(start_delimiter, end_delimiter);
    };

    /**
     * Handles toolbar ability selection
     */
    const handleAbilityInsert = (ability: Ability) => {
        message += ` ${MESSAGE_DELIMITERS.ABILITY_START}${ability.name}${MESSAGE_DELIMITERS.ABILITY_END}`;
    };

    /**
     * Handles toolbar characters selection
     */
    const handleCharacterInsert = (characters: MinimalCharacter[]) => {
        characters.forEach((c) => {
            message += ` ${MESSAGE_DELIMITERS.MENTION_START}${c.name}${MESSAGE_DELIMITERS.MENTION_END}`;
        });
    };

    /**
     * Automatically calculates message type based on recipients and message content
     * Last user action has priority
     */
    $effect(() => {
        const has_recipients = whisper_recipients.length > 0;
        const has_plus = message.trim().charAt(0) === "+";

        // Detect what changed
        const message_changed = message !== previous_message;
        const recipients_changed = whisper_recipients.length !== previous_recipients_count;

        let new_type: MessageType | null = null;

        // Message changed - check for + priority
        if (message_changed) {
            if (has_plus) {
                new_type = MESSAGE_TYPE.OFFGAME_NOTE;
                // Clear recipients when + is added
                if (has_recipients) {
                    whisper_recipients = [];
                }
            } else if (previous_message.trim().charAt(0) === "+" && !has_plus) {
                // User removed the +
                new_type = has_recipients ? MESSAGE_TYPE.WHISPER : MESSAGE_TYPE.PUBLIC;
            }
        }

        // Recipients changed - check recipients priority
        if (recipients_changed && new_type === null) {
            if (has_recipients) {
                new_type = MESSAGE_TYPE.WHISPER;
                // Remove + when recipients are added
                if (has_plus) {
                    message = message.trim().substring(1);
                }
            } else if (previous_recipients_count > 0 && !has_recipients) {
                // User removed all recipients
                new_type = has_plus ? MESSAGE_TYPE.OFFGAME_NOTE : MESSAGE_TYPE.PUBLIC;
            }
        }

        // Update type if calculated
        if (new_type !== null) {
            message_type = new_type;
        }

        // Update previous values
        previous_message = message;
        previous_recipients_count = whisper_recipients.length;
    });

    /**
     * Sends writing status to server
     */
    const sendWritingStatus = async (writing: boolean) => {
        if (!logged_character?.id) return;

        try {
            await fetch(`/api/chat/${location.id}/writing-status`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    character_id: logged_character.id,
                    is_writing: writing
                })
            });
        } catch (error) {
            console.error("Error sending writing status:", JSON.stringify(error, null, 5));
        }
    };

    /**
     * Handles writing status updates with debouncing
     */
    $effect(() => {
        const has_content = message.trim().length > 0;

        // Clear existing timeout
        if (writing_status_timeout) {
            clearTimeout(writing_status_timeout);
            writing_status_timeout = undefined;
        }

        if (has_content) {
            if (!is_writing) {
                // User started writing
                is_writing = true;
                sendWritingStatus(true);
            }

            // Set timeout to stop writing status after inactivity
            writing_status_timeout = setTimeout(() => {
                is_writing = false;
                sendWritingStatus(false);
                writing_status_timeout = undefined;
            }, SSE_WRITING_STATUS_DEBOUNCE_MS);
        } else if (is_writing) {
            // User cleared the message
            is_writing = false;
            sendWritingStatus(false);
        }
    });

    /**
     * Handles manual type change from select
     * Modifies message content and recipients to match the selected type and
     * sets the type explicitly. Previous values are synced so the automatic
     * $effect does not override this explicit user choice.
     */
    const onAtionTypeChange = (e: Event) => {
        const target = e.currentTarget as HTMLSelectElement;
        const new_type = target.value as MessageType;

        // Handle transition TO offgame_note: add +
        if (new_type === MESSAGE_TYPE.OFFGAME_NOTE) {
            if (message.trim().charAt(0) !== "+") {
                message = "+" + message;
            }
            whisper_recipients = [];
        }

        // Handle transition TO whisper: remove +
        if (new_type === MESSAGE_TYPE.WHISPER) {
            if (message.trim().charAt(0) === "+") {
                message = message.trim().substring(1);
            }
        }

        // Handle transition TO public: remove + and clear recipients
        if (new_type === MESSAGE_TYPE.PUBLIC) {
            if (message.trim().charAt(0) === "+") {
                message = message.trim().substring(1);
            }
            whisper_recipients = [];
        }

        // Handle transition TO master_note: remove + and clear recipients
        if (new_type === MESSAGE_TYPE.MASTER_NOTE) {
            if (message.trim().charAt(0) === "+") {
                message = message.trim().substring(1);
            }
            whisper_recipients = [];
        }

        // Set the type explicitly and sync previous values so the automatic
        // $effect treats this as "no change" and keeps the user's choice
        message_type = new_type;
        previous_message = message;
        previous_recipients_count = whisper_recipients.length;
    };
</script>

<div class="message-form-action-tab h-100">
    <Row>
        <Col md="10" class="main-content-col">
            <Row class="action-toolbar">
                <Col md="auto">
                    <MessageToolbar
                        direction={toolbar_open_direction}
                        message_is_master_note={message_type === MESSAGE_TYPE.MASTER_NOTE}
                        character_abilities={logged_character?.abilities || all_abilities}
                        all_characters={all_characters.filter((c) => c.id !== logged_character?.id)}
                        items={[]}
                        {all_abilities}
                        oninsert={handleToolbarInsert}
                        onabilityselect={handleAbilityInsert}
                        oncharactersselect={handleCharacterInsert} />
                </Col>
                <Col md="auto">
                    <FormGroup>
                        <Input
                            type="text"
                            id="character-tag"
                            placeholder="Tag personaggio"
                            bind:value={character_tag} />
                    </FormGroup>
                </Col>
                <Col md="auto">
                    <InputAutocomplete
                        id="whisper-recipients"
                        name="whisper-recipients"
                        class="toolbar-autocomplete"
                        placeholder="Sussurra a..."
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
                </Col>
            </Row>
            <Row class="action-textarea">
                <FormGroup>
                    <!-- svelte-ignore element_invalid_self_closing_tag -->
                    <textarea
                        bind:this={textarea_element}
                        bind:value={message}
                        id="message-text"
                        class="form-control"
                        placeholder="Scrivi qui la tua azione..." />
                </FormGroup>
            </Row>
            <Row class="message-tag-row d-flex justify-content-between align-items-center">
                <Col md="10">
                    <Input
                        type="text"
                        id="message-tag"
                        placeholder="Tag azione"
                        bind:value={message_tag} />
                </Col>
                <Col md="2">
                    <small class={char_count_class}>
                        {real_message.length} / {max_message_length}
                    </small>
                </Col>
            </Row>
        </Col>

        <Col md="2" class="d-flex flex-column justify-content-start">
            <!-- Message Type Selector -->
            <FormGroup floating label="Tipo Azione">
                <Input
                    type="select"
                    id="message-type"
                    value={message_type}
                    onchange={onAtionTypeChange}>
                    {#each message_types as type}
                        <option value={type.value}>{type.label}</option>
                    {/each}
                </Input>
            </FormGroup>
            <Button
                color="primary"
                disabled={!can_submit}
                onclick={handleSubmit}
                class={`submit-btn ${is_submitting ? "disabled" : ""}`}>
                {is_submitting ? "Invio in corso..." : "Invia Azione"}
            </Button>
        </Col>
    </Row>
</div>

<style>
    .message-form-action-tab {
        padding: 0.5rem 1rem;
        height: 100%;
        overflow: visible;
        display: flex;
        flex-direction: column;
    }

    .message-form-action-tab :global(> .row) {
        flex: 1;
        min-height: 0;
    }

    .message-form-action-tab :global(.submit-btn) {
        width: 100%;
    }

    .message-form-action-tab :global(.main-content-col) {
        display: flex !important;
        flex-direction: column !important;
        height: 100% !important;
    }

    .message-form-action-tab :global(.action-toolbar) {
        flex: 0 0 auto;
        display: flex !important;
        flex-direction: row !important;
        flex-wrap: nowrap;
        align-content: center;
        overflow: visible;
        z-index: 1000;
    }

    .message-form-action-tab :global(.action-toolbar > :first-child) {
        flex: 0 0 auto;
    }

    .message-form-action-tab :global(.action-toolbar > :not(:first-child)) {
        flex: 1;
        min-width: 0;
    }

    .message-form-action-tab :global(.action-textarea) {
        flex: 1;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        min-height: 0;
    }

    .message-form-action-tab :global(.action-textarea > div) {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        position: relative;
    }

    .message-form-action-tab :global(.message-tag-row) {
        flex: 0 0 auto;
        margin-top: 0.5rem;
    }

    .message-form-action-tab :global(textarea) {
        flex: 1;
        min-height: 50px;
        resize: none;
    }

    .message-form-action-tab :global(input[type="text"].form-control) {
        height: 95%;
    }

    .message-form-action-tab
        :global(.toolbar-autocomplete .input-wrapper.form-control::-webkit-scrollbar) {
        display: none; /* Chrome/Safari/Opera */
    }

    .characters-limit {
        padding: 0.1rem 0.75rem;
        pointer-events: none;
        border-radius: 0.25rem;
    }

    /* The id outranks the themed form-control face, which is too ornate for long actions. */
    #message-text {
        resize: none;
        min-height: 50px;
        font-family: var(--font-reading);
        font-weight: 400;
    }

    .character-count {
        font-size: 0.875rem;
    }

    :has(.character-count) {
        font-size: 0.875rem;
        text-align: center;
    }

    @media (max-width: 768px) {
        .message-form-action-tab {
            flex: 1;
            min-height: 0;
        }

        .message-form-action-tab :global(> .row) {
            flex-direction: column;
            flex-wrap: nowrap;
        }

        .message-form-action-tab :global(.main-content-col) {
            flex: 1 1 auto !important;
            min-height: 0 !important;
        }

        .message-form-action-tab :global(.action-toolbar) {
            flex-wrap: wrap !important;
            flex-direction: row !important;
        }

        .message-form-action-tab :global(.action-toolbar > *) {
            flex: 1 1 100% !important;
        }

        .message-form-action-tab :global(.row > .col-md-2) {
            flex: 0 0 auto;
        }

        .message-form-action-tab :global(.row.action-textarea) {
            margin-top: 1rem;
            flex: 1 1 auto;
            min-height: 0;
        }

        .message-form-action-tab :global(.message-tag-row) {
            flex-direction: column-reverse;
            gap: 0.5rem;
        }

        :global(:has(#message-tag)) {
            margin-bottom: 0.2rem;
        }
    }
</style>
