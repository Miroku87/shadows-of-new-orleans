<script lang="ts" generics="T">
    import type { DropdownPosition } from "$lib/types/input_autocomplete";

    interface InputAutocompleteProps<T = unknown> {
        id?: string; // Optional ID for the component
        name?: string; // Optional name for the input field
        class?: string; // Optional CSS classes to apply to the container
        items: T[]; //Array of objects to filter and select from
        search_field: keyof T; // Name of the field in the object used for searching
        display_field: keyof T; //Name of the field in the object used for display in the dropdown
        unique_field?: keyof T; // Field used for uniqueness comparison (defaults to search_field)
        debounce?: number; // Debounce time in milliseconds for search input
        allow_duplicates?: boolean; // Whether to allow selecting the same item multiple times
        max_selections?: number; //Maximum number of items that can be selected (undefined = unlimited)
        max_dropdown_items?: number; // Maximum number of items to show in the dropdown menu
        show_on_focus?: boolean; // Show dropdown with initial items when input receives focus
        initial_items_count?: number; // Number of items to show when focused (defaults to max_dropdown_items)
        placeholder?: string; // Placeholder text for the input field
        selected_items: T[]; // Array of currently selected items (bidirectional binding)
    }

    const {
        id,
        name,
        class: class_name = "",
        items,
        search_field,
        display_field,
        unique_field = search_field,
        debounce = 300,
        allow_duplicates = false,
        max_selections,
        max_dropdown_items = 10,
        show_on_focus = false,
        initial_items_count = max_dropdown_items,
        placeholder = "",
        selected_items = $bindable([])
    }: InputAutocompleteProps<T> = $props();

    let search_text = $state("");
    let filtered_items = $state<T[]>([]);
    let show_dropdown = $state(false);
    let dropdown_position = $state<DropdownPosition>("below");
    let selected_index = $state(-1);
    let selected_badge_index = $state(-1);
    let debounce_timer: number | undefined = $state(undefined);
    let input_element: HTMLInputElement | undefined = $state();
    let dropdown_element: HTMLDivElement | undefined = $state();
    let container_element: HTMLDivElement | undefined = $state();
    let wrapper_element: HTMLDivElement | undefined = $state();

    // Generate unique ID for the component for ARIA accessibility
    const component_id = $derived(id || `autocomplete-${Math.random().toString(36).slice(2, 11)}`);

    /**
     * Checks if an item is already selected
     */
    const isItemSelected = (item: T): boolean => {
        return selected_items.some((selected) => selected[unique_field] === item[unique_field]);
    };

    /**
     * Filters items based on search text with case-insensitive substring matching
     */
    const filterItems = () => {
        if (!search_text.trim()) {
            filtered_items = [];
            show_dropdown = false;
            return;
        }

        const search_lower = search_text.toLowerCase();
        let available_items = items.filter((item) => {
            const search_value = String(item[search_field]).toLowerCase();
            return search_value.includes(search_lower);
        });

        // Remove already selected items if duplicates not allowed
        if (!allow_duplicates) {
            available_items = available_items.filter((item) => !isItemSelected(item));
        }

        filtered_items = available_items.slice(0, max_dropdown_items);
        show_dropdown = filtered_items.length > 0;
        selected_index = filtered_items.length > 0 ? 0 : -1;

        // Calculate dropdown position
        if (show_dropdown && container_element) {
            calculateDropdownPosition();
        }
    };

    /**
     * Calculates whether dropdown should appear above or below input
     */
    const calculateDropdownPosition = () => {
        if (!container_element || !dropdown_element) return;

        const container_rect = container_element.getBoundingClientRect();
        const dropdown_height = Math.min(filtered_items.length * 40, 400); // Estimate dropdown height
        const space_below = window.innerHeight - container_rect.bottom;
        const space_above = container_rect.top;

        dropdown_position =
            space_below < dropdown_height && space_above > space_below ? "above" : "below";
    };

    /**
     * Shows initial items when input receives focus
     */
    const showInitialItems = () => {
        let available_items = items;

        // Remove already selected items if duplicates not allowed
        if (!allow_duplicates) {
            available_items = available_items.filter((item) => !isItemSelected(item));
        }

        // Take only the first N items after filtering
        filtered_items = available_items.slice(0, initial_items_count);
        show_dropdown = filtered_items.length > 0;
        selected_index = filtered_items.length > 0 ? 0 : -1;

        // Calculate dropdown position
        if (show_dropdown && container_element) {
            calculateDropdownPosition();
        }
    };

    /**
     * Handles focus event on input
     */
    const handleFocus = () => {
        if (show_on_focus && search_text === "") {
            showInitialItems();
        }
    };

    /**
     * Handles input with debounce
     */
    const handleInput = (event: Event) => {
        const target = event.target as HTMLInputElement;
        search_text = target.value;

        if (debounce_timer) {
            clearTimeout(debounce_timer);
        }

        debounce_timer = window.setTimeout(() => {
            filterItems();
        }, debounce);
    };

    /**
     * Selects an item and adds it to selected items
     */
    const selectItem = (item: T) => {
        // Check max selections limit
        if (max_selections !== undefined && selected_items.length >= max_selections) {
            return;
        }

        // Check duplicates
        if (!allow_duplicates && isItemSelected(item)) {
            return;
        }

        selected_items.push(item);
        search_text = "";
        filtered_items = [];
        show_dropdown = false;
        selected_index = -1;

        // Focus back to input
        input_element?.focus();
    };

    /**
     * Removes an item from selected items
     */
    const removeItem = (index: number) => {
        selected_items.splice(index, 1);
    };

    /**
     * Scrolls the selected badge into view, centered in the container
     */
    const scrollBadgeIntoView = (badge_index: number) => {
        if (!wrapper_element) return;

        const badge_elements = wrapper_element.querySelectorAll(".badge");
        const badge_element = badge_elements[badge_index] as HTMLElement;

        if (badge_element) {
            badge_element.scrollIntoView({
                behavior: "smooth",
                block: "nearest",
                inline: "start"
            });
        }
    };

    /**
     * Handles keyboard navigation in dropdown
     */
    const handleDropdownKeydown = (event: KeyboardEvent) => {
        switch (event.key) {
            case "ArrowDown":
                event.preventDefault();
                selected_index = Math.min(selected_index + 1, filtered_items.length - 1);
                break;

            case "ArrowUp":
                event.preventDefault();
                selected_index = Math.max(selected_index - 1, 0);
                break;

            case "Enter":
                event.preventDefault();
                if (selected_index >= 0 && selected_index < filtered_items.length) {
                    selectItem(filtered_items[selected_index]);
                }
                break;

            case "Escape":
                event.preventDefault();
                show_dropdown = false;
                search_text = "";
                filtered_items = [];
                selected_index = -1;
                break;
        }
    };

    /**
     * Handles keyboard navigation for badges
     */
    const handleBadgeNavigation = (event: KeyboardEvent) => {
        switch (event.key) {
            case "ArrowLeft":
                event.preventDefault();
                if (selected_badge_index > 0) {
                    selected_badge_index--;
                    scrollBadgeIntoView(selected_badge_index);
                }
                break;

            case "ArrowRight":
                event.preventDefault();
                if (selected_badge_index < selected_items.length - 1) {
                    selected_badge_index++;
                    scrollBadgeIntoView(selected_badge_index);
                } else {
                    // Return to input
                    selected_badge_index = -1;
                    input_element?.focus();
                }
                break;

            case "Backspace":
            case "Delete":
                event.preventDefault();
                if (selected_badge_index >= 0 && selected_badge_index < selected_items.length) {
                    const index_to_remove = selected_badge_index;
                    const new_index =
                        selected_badge_index > 0
                            ? selected_badge_index - 1
                            : selected_items.length > 1
                              ? 0
                              : -1;

                    removeItem(index_to_remove);
                    selected_badge_index = new_index;

                    if (new_index === -1) {
                        input_element?.focus();
                    } else {
                        scrollBadgeIntoView(new_index);
                    }
                }
                break;

            case "Escape":
                event.preventDefault();
                selected_badge_index = -1;
                input_element?.focus();
                break;
        }
    };

    /**
     * Handles keyboard navigation in input
     */
    const handleKeydown = (event: KeyboardEvent) => {
        // If a badge is selected, handle badge navigation
        if (selected_badge_index >= 0) {
            handleBadgeNavigation(event);
            return;
        }

        // If dropdown is showing, handle dropdown navigation
        if (show_dropdown) {
            handleDropdownKeydown(event);
            return;
        }

        // Handle input-specific keys
        const target = event.target as HTMLInputElement;
        const cursor_position = target.selectionStart ?? 0;

        switch (event.key) {
            case "Backspace":
                if (search_text === "" && selected_items.length > 0) {
                    event.preventDefault();
                    removeItem(selected_items.length - 1);
                }
                break;

            case "ArrowLeft":
                if (cursor_position === 0 && search_text === "" && selected_items.length > 0) {
                    event.preventDefault();
                    selected_badge_index = selected_items.length - 1;
                    scrollBadgeIntoView(selected_badge_index);
                }
                break;

            case "Escape":
                if (search_text !== "") {
                    event.preventDefault();
                    search_text = "";
                    filtered_items = [];
                    show_dropdown = false;
                }
                break;
        }
    };

    /**
     * Closes dropdown when clicking outside
     */
    const handleClickOutside = (event: MouseEvent) => {
        if (
            container_element &&
            !container_element.contains(event.target as Node) &&
            dropdown_element &&
            !dropdown_element.contains(event.target as Node)
        ) {
            show_dropdown = false;
            selected_index = -1;
        }
    };

    $effect(() => {
        document.addEventListener("click", handleClickOutside);
        return () => {
            document.removeEventListener("click", handleClickOutside);
            if (debounce_timer) {
                clearTimeout(debounce_timer);
            }
        };
    });

    /**
     * Scrolls input into view when user is typing
     */
    $effect(() => {
        // Track search_text to trigger scroll when typing
        if (search_text && input_element && wrapper_element) {
            input_element.scrollIntoView({
                behavior: "smooth",
                block: "nearest",
                inline: "end"
            });
        }
    });
</script>

<div class="input-autocomplete-container {class_name}" bind:this={container_element}>
    <div class="input-wrapper form-control" bind:this={wrapper_element}>
        {#each selected_items as item, index (item[unique_field])}
            <span
                class="badge bg-primary me-1"
                class:badge-selected={index === selected_badge_index}>
                {String(item[display_field])}
                <button
                    type="button"
                    class="btn-close btn-close-white ms-1"
                    aria-label="Remove {String(item[display_field])}"
                    onclick={() => removeItem(index)}>
                </button>
            </span>
        {/each}
        <input
            {id}
            {name}
            type="text"
            class="autocomplete-input"
            bind:this={input_element}
            value={search_text}
            onfocus={handleFocus}
            oninput={handleInput}
            onkeydown={handleKeydown}
            {placeholder}
            disabled={max_selections !== undefined && selected_items.length >= max_selections}
            role="combobox"
            aria-expanded={show_dropdown}
            aria-controls="autocomplete-listbox-{component_id}"
            aria-activedescendant={selected_index >= 0 ? `option-${component_id}-${selected_index}` : undefined}
            aria-autocomplete="list" />
    </div>

    {#if show_dropdown}
        <div
            id="autocomplete-listbox-{component_id}"
            class="dropdown-menu show"
            class:dropdown-above={dropdown_position === "above"}
            class:dropdown-below={dropdown_position === "below"}
            bind:this={dropdown_element}
            role="listbox"
            aria-label="Suggestions">
            {#each filtered_items as item, index (item[unique_field])}
                <button
                    id="option-{component_id}-{index}"
                    type="button"
                    class="dropdown-item"
                    class:active={index === selected_index}
                    onclick={() => selectItem(item)}
                    role="option"
                    aria-selected={index === selected_index}>
                    {String(item[display_field])}
                </button>
            {/each}
        </div>
    {/if}
</div>

<style>
    .input-autocomplete-container {
        position: relative;
        width: 100%;
    }

    .input-wrapper {
        display: flex;
        flex-wrap: nowrap;
        overflow-x: auto;
        align-items: center;
        gap: 0.25rem;
        padding: 0.375rem 0.75rem;
    }

    .autocomplete-input {
        flex: 1 0 auto;
        min-width: 120px;
        border: none;
        outline: none;
        background: transparent;
        line-height: unset;
    }

    .autocomplete-input:disabled {
        background-color: transparent;
        opacity: 0.5;
    }

    .badge {
        display: inline-flex;
        align-items: center;
        white-space: nowrap;
        transition:
            box-shadow 0.2s ease,
            outline 0.2s ease;
    }

    .badge-selected {
        outline: 1px solid var(--bs-primary);
        outline-offset: 1px;
    }

    .btn-close {
        padding: 0;
        width: 0.75em;
        height: 0.75em;
        font-size: 0.75rem;
        opacity: 0.8;
    }

    .btn-close:hover {
        opacity: 1;
    }

    .dropdown-menu {
        position: absolute;
        left: 0;
        right: 0;
        max-height: 400px;
        overflow-y: auto;
        z-index: 1000;
        margin: 0;
    }

    .dropdown-below {
        top: 100%;
        margin-top: 0.125rem;
    }

    .dropdown-above {
        bottom: 100%;
        margin-bottom: 0.125rem;
    }

    .dropdown-item {
        cursor: pointer;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .dropdown-item:hover,
    .dropdown-item.active {
        background-color: var(--gold-tint);
        color: var(--gold-light);
    }
</style>
