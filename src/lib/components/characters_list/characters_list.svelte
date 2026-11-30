<script lang="ts">
    import type {
        PrivateCharacter,
        PublicCharacter,
        PaginatedCharactersResponse,
        PublicCharacterWithLocation,
        PrivateCharacterWithLocation
    } from "$lib/types/character";
    import { ROLE_MASTER, ROLE_ADMIN } from "$lib/types/character";
    import {
        ACTIVITY_STATUS_ONLINE,
        ACTIVITY_STATUS_IDLE,
        ACTIVITY_STATUS_OFFLINE,
        type ActivityStatus
    } from "$lib/config/chat_presence";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import { privateMessagingManager } from "$lib/managers/private_messaging_manager.svelte";
    import { DEFAULT_MESSAGE_TYPE_FROM_EXTERNAL } from "$lib/config/private_messaging";
    import {
        Table,
        Badge,
        Button,
        Icon,
        Input,
        Pagination,
        PaginationItem,
        PaginationLink
    } from "@sveltestrap/sveltestrap";
    import Loading from "$components/ui/loading.svelte";
    import { ROLE_TRANSLATIONS, STATUS_TRANSLATIONS } from "$lib/utils/character";
    import { capitalize } from "$lib/utils/strings";

    let characters: (
        | PublicCharacter
        | PrivateCharacter
        | PublicCharacterWithLocation
        | PrivateCharacterWithLocation
    )[] = $state([]);
    let total_count: number = $state(0);
    let character_activity_map: Map<number, ActivityStatus> = $state(new Map());
    let is_loading: boolean = $state(false);
    let logged_character: PrivateCharacter | null = $derived(characterManager.getCharacter());

    // Filter and sort state
    let search_query: string = $state("");
    let sort_column: string | null = $state("is_online");
    let sort_direction: "asc" | "desc" = $state("asc");
    let current_page: number = $state(0);
    let page_size: number = $state(20);

    // Debounce timer
    let search_timeout: ReturnType<typeof setTimeout> | null = $state(null);

    let is_master_or_admin: boolean = $derived.by(() => {
        if (!logged_character) return false;
        return logged_character.role === ROLE_MASTER || logged_character.role === ROLE_ADMIN;
    });

    // Calculate pagination values
    let total_pages: number = $derived(Math.ceil(total_count / page_size));
    let start_index: number = $derived(current_page * page_size + 1);
    let end_index: number = $derived(Math.min((current_page + 1) * page_size, total_count));

    /**
     * Opens the character sheet modal for the given character
     */
    const openCharacterSheet = (character: PublicCharacter | PrivateCharacter) => {
        modalsManager.openModal("character_sheet", "xl", { character });
    };

    /**
     * Opens the messaging modal with preselected recipient
     */
    const openMessageCompose = (character_id: number) => {
        modalsManager.openModal("private_messages", "xl", {
            initial_view: "compose",
            initial_type: DEFAULT_MESSAGE_TYPE_FROM_EXTERNAL,
            preselected_recipient_ids: [character_id]
        });
    };

    /**
     * Check if character has location data
     */
    const hasLocation = (
        character:
            | PublicCharacter
            | PrivateCharacter
            | PublicCharacterWithLocation
            | PrivateCharacterWithLocation
    ): character is PublicCharacterWithLocation | PrivateCharacterWithLocation => {
        return "current_location" in character;
    };

    /**
     * Get location display text
     */
    const getLocationText = (
        character:
            | PublicCharacter
            | PrivateCharacter
            | PublicCharacterWithLocation
            | PrivateCharacterWithLocation
    ): string => {
        if (hasLocation(character) && character.current_location) {
            return character.current_location.location_name;
        }
        return "N.D.";
    };

    /**
     * Get activity status for a character
     */
    const getCharacterActivityStatus = (character_id: number): ActivityStatus => {
        return character_activity_map.get(character_id) || ACTIVITY_STATUS_OFFLINE;
    };

    /**
     * Manually refresh the table data
     */
    const handleRefresh = () => {
        fetchCharacters();
    };

    /**
     * Returns the status label and color for a character
     */
    const getCharacterStatus = (
        character: PublicCharacter | PrivateCharacter
    ): { label: string; color: string } => {
        const label = STATUS_TRANSLATIONS[character.status] || "Sconosciuto";

        const color_map: Record<string, string> = {
            draft: "secondary",
            pending_approval: "warning",
            approved: "success",
            canceled: "danger"
        };

        return {
            label,
            color: color_map[character.status] || "dark"
        };
    };

    /**
     * Fetches characters with current filters, sort, and pagination
     */
    const fetchCharacters = async () => {
        try {
            is_loading = true;

            // Build query params
            const params = new URLSearchParams();
            if (search_query) params.append("search", search_query);
            if (sort_column) params.append("order_by", sort_column);
            params.append("order_direction", sort_direction);
            params.append("limit", page_size.toString());
            params.append("offset", (current_page * page_size).toString());

            const response = await fetch(`/api/characters?${params.toString()}`, {
                method: "GET",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "include"
            });

            if (!response.ok) {
                const error_data = await response.json();
                throw new Error(
                    error_data.message || "Errore durante il recupero dell'elenco personaggi"
                );
            }

            const respJSON: PaginatedCharactersResponse = await response.json();
            characters = respJSON.characters;
            total_count = respJSON.total_count;
            const status_entries = respJSON.character_activity_statuses ?? [];
            character_activity_map = new Map(
                status_entries.map((s) => [s.character_id, s.activity_status])
            );
        } catch (e: unknown) {
            console.error("Error fetching characters:", e);
            characters = [];
            total_count = 0;
        } finally {
            is_loading = false;
        }
    };

    /**
     * Handles search input with debounce
     */
    const handleSearchInput = () => {
        if (search_timeout) {
            clearTimeout(search_timeout);
        }

        search_timeout = setTimeout(() => {
            current_page = 0; // Reset to first page on search
            fetchCharacters();
        }, 300);
    };

    /**
     * Handles column header click for sorting
     */
    const handleSort = (column: string) => {
        if (sort_column === column) {
            // Toggle direction
            sort_direction = sort_direction === "asc" ? "desc" : "asc";
        } else {
            // New column, default to asc
            sort_column = column;
            sort_direction = "asc";
        }
        current_page = 0; // Reset to first page on sort
        fetchCharacters();
    };

    /**
     * Handles page size change
     */
    const handlePageSizeChange = (event: Event) => {
        const target = event.target as HTMLSelectElement;
        page_size = parseInt(target.value);
        current_page = 0; // Reset to first page
        fetchCharacters();
    };

    /**
     * Handles page change
     */
    const goToPage = (page: number) => {
        if (page < 0 || page >= total_pages) return;
        current_page = page;
        fetchCharacters();
    };

    /**
     * Returns sort indicator icon for a column
     */
    const getSortIndicator = (column: string): string => {
        if (sort_column !== column) return "⇅";
        return sort_direction === "asc" ? "▲" : "▼";
    };

    // Initial load - only run once when component mounts
    let has_loaded = $state(false);
    $effect(() => {
        if (!has_loaded) {
            has_loaded = true;
            fetchCharacters();
        }
    });
</script>

<div class="characters-list-container p-3">
    <h3 class="mb-4">Elenco Personaggi</h3>

    <!-- Search and Refresh Controls -->
    <div class="controls-row mb-3 d-flex justify-content-between align-items-center gap-3">
        <div class="search-wrapper">
            <Input
                id="search-input"
                type="text"
                placeholder="Cerca per nome, razza, ruolo..."
                bind:value={search_query}
                oninput={handleSearchInput}
                bsSize="sm" />
        </div>

        <Button color="primary" size="sm" onclick={handleRefresh} disabled={is_loading}>
            <i class="bi bi-arrow-clockwise"></i>
            Aggiorna
        </Button>
    </div>

    {#if characters.length === 0 && !is_loading}
        <div class="alert alert-info">Nessun personaggio trovato.</div>
    {:else}
        <div class="table-container" class:loading={is_loading}>
            <Table hover responsive class="characters-table">
                <thead>
                    <tr>
                        <th
                            class="text-center sortable-header text-nowrap"
                            style="width: 80px;"
                            role="button"
                            tabindex="0"
                            onclick={() => handleSort("is_online")}
                            onkeydown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    handleSort("is_online");
                                }
                            }}
                            aria-label="Ordina per stato online">
                            Online {getSortIndicator("is_online")}
                        </th>
                        <th
                            class="sortable-header"
                            role="button"
                            tabindex="0"
                            onclick={() => handleSort("name")}
                            onkeydown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    handleSort("name");
                                }
                            }}
                            aria-label="Ordina per nome">
                            Nome {getSortIndicator("name")}
                        </th>
                        <th
                            class="sortable-header"
                            role="button"
                            tabindex="0"
                            onclick={() => handleSort("race")}
                            onkeydown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    handleSort("race");
                                }
                            }}
                            aria-label="Ordina per razza">
                            Razza {getSortIndicator("race")}
                        </th>
                        <th
                            class="sortable-header d-none d-lg-table-cell"
                            role="button"
                            tabindex="0"
                            onclick={() => handleSort("sub_race")}
                            onkeydown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    handleSort("sub_race");
                                }
                            }}
                            aria-label="Ordina per sottorazza">
                            Sottorazza {getSortIndicator("sub_race")}
                        </th>
                        <th
                            class="sortable-header d-none d-lg-table-cell"
                            role="button"
                            tabindex="0"
                            onclick={() => handleSort("location_name")}
                            onkeydown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    handleSort("location_name");
                                }
                            }}
                            aria-label="Ordina per posizione">
                            Posizione {getSortIndicator("location_name")}
                        </th>
                        <th
                            class="text-center sortable-header text-nowrap"
                            role="button"
                            tabindex="0"
                            onclick={() => handleSort("available_to_play")}
                            onkeydown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    handleSort("available_to_play");
                                }
                            }}
                            aria-label="Ordina per disponibilità">
                            Disponibile {getSortIndicator("available_to_play")}
                        </th>
                        <th
                            class="sortable-header"
                            role="button"
                            tabindex="0"
                            onclick={() => handleSort("role")}
                            onkeydown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    handleSort("role");
                                }
                            }}
                            aria-label="Ordina per ruolo">
                            Ruolo {getSortIndicator("role")}
                        </th>
                        {#if is_master_or_admin}
                            <th
                                class="sortable-header"
                                role="button"
                                tabindex="0"
                                onclick={() => handleSort("status")}
                                onkeydown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        handleSort("status");
                                    }
                                }}
                                aria-label="Ordina per stato">
                                Stato {getSortIndicator("status")}
                            </th>
                        {/if}
                        <th class="text-center" style="width: 80px;">Azioni</th>
                    </tr>
                </thead>
                <tbody>
                    {#each characters as character (character.id)}
                        {@const activity_status = getCharacterActivityStatus(character.id)}
                        <tr class="character-row" onclick={() => openCharacterSheet(character)}>
                            <td class="text-center align-middle">
                                <span
                                    class="character-online-indicator"
                                    class:online={activity_status === ACTIVITY_STATUS_ONLINE}
                                    class:idle={activity_status === ACTIVITY_STATUS_IDLE}
                                    class:offline={activity_status === ACTIVITY_STATUS_OFFLINE}
                                    title={activity_status === ACTIVITY_STATUS_ONLINE
                                        ? 'Online'
                                        : activity_status === ACTIVITY_STATUS_IDLE
                                            ? 'Inattivo'
                                            : 'Offline'}>
                                </span>
                            </td>
                            <td class="align-middle">
                                <strong>{capitalize(character.name)}</strong>
                            </td>
                            <td class="align-middle">
                                {capitalize(character.race || "-")}
                            </td>
                            <td class="align-middle d-none d-lg-table-cell">
                                {capitalize(character.sub_race || "-")}
                            </td>
                            <td class="align-middle d-none d-lg-table-cell">{getLocationText(character)}</td>
                            <td class="text-center text-muted">
                                {#if character.available_to_play}
                                    <Icon name="check-circle" class="available-yes" />
                                {:else}
                                    <Icon name="x-circle" class="available-no" />
                                {/if}
                            </td>
                            <td class="align-middle">
                                {capitalize(
                                    ROLE_TRANSLATIONS[character.role] || character.role || "-"
                                )}
                            </td>
                            {#if is_master_or_admin}
                                {@const status = getCharacterStatus(character)}
                                <td class="align-middle">
                                    <Badge color={status.color}>{status.label}</Badge>
                                </td>
                            {/if}
                            <td class="text-center align-middle">
                                {#if logged_character && character.id !== logged_character.id}
                                    <Button
                                        color="link"
                                        size="sm"
                                        onclick={(e) => {
                                            e.stopPropagation();
                                            openMessageCompose(character.id);
                                        }}
                                        title="Invia messaggio">
                                        <Icon name="chat-dots" />
                                    </Button>
                                {/if}
                            </td>
                        </tr>
                    {/each}
                </tbody>
            </Table>

            <!-- Pagination Controls -->
            <div class="pagination-container mt-3">
                <div class="pagination-top-row mb-2">
                    <div class="d-flex align-items-center gap-2">
                        <span class="text-nowrap" style="font-size: 0.875rem;">
                            Righe per pagina:
                        </span>
                        <Input
                            id="page-size-select"
                            type="select"
                            bind:value={page_size}
                            onchange={handlePageSizeChange}
                            bsSize="sm"
                            style="width: auto;">
                            <option value={20}>20</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                        </Input>
                    </div>

                    <div></div>

                    <div class="pagination-info text-end">
                        Mostrando {start_index}-{end_index} di {total_count} personaggi
                    </div>
                </div>

                <div class="d-flex justify-content-center">
                    <Pagination>
                        <PaginationItem disabled={current_page === 0}>
                            <PaginationLink
                                first
                                onclick={() => goToPage(0)}
                                aria-label="Prima pagina" />
                        </PaginationItem>
                        <PaginationItem disabled={current_page === 0}>
                            <PaginationLink
                                previous
                                onclick={() => goToPage(current_page - 1)}
                                aria-label="Pagina precedente" />
                        </PaginationItem>

                        {#each Array.from({ length: Math.min(5, total_pages) }, (_, i) => {
                            const start = Math.max(0, Math.min(current_page - 2, total_pages - 5));
                            return start + i;
                        }) as page}
                            <PaginationItem active={page === current_page}>
                                <PaginationLink
                                    onclick={() => goToPage(page)}
                                    aria-label={`Pagina ${page + 1}`}>
                                    {page + 1}
                                </PaginationLink>
                            </PaginationItem>
                        {/each}

                        <PaginationItem disabled={current_page >= total_pages - 1}>
                            <PaginationLink
                                next
                                onclick={() => goToPage(current_page + 1)}
                                aria-label="Pagina successiva" />
                        </PaginationItem>
                        <PaginationItem disabled={current_page >= total_pages - 1}>
                            <PaginationLink
                                last
                                onclick={() => goToPage(total_pages - 1)}
                                aria-label="Ultima pagina" />
                        </PaginationItem>
                    </Pagination>
                </div>
            </div>
        </div>
    {/if}
</div>

<style>
    .characters-list-container {
        max-width: 100%;
        overflow-x: auto;
    }

    .controls-row {
        flex-wrap: nowrap;
    }

    @media (max-width: 991px) {
        .controls-row {
            flex-wrap: wrap;
        }
    }

    .search-wrapper {
        min-width: 250px;
        max-width: 400px;
        flex: 1 1 auto;
    }

    .pagination-top-row {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 1rem;
    }

    .pagination-info {
        white-space: nowrap;
    }

    .table-container {
        position: relative;
        transition: opacity 0.15s ease;
    }

    .table-container.loading {
        opacity: 0.5;
        pointer-events: none;
    }

    :global(.characters-table) {
        margin-bottom: 0;
        font-size: 16px;
    }

    /* Compact headers and cells keep all nine columns inside the modal without scrolling. */
    :global(.characters-table th) {
        font-size: 15px;
        letter-spacing: 0.02em;
    }

    :global(.characters-table :is(th, td)) {
        padding-inline: var(--space-2);
    }

    .sortable-header {
        cursor: pointer;
        user-select: none;
        transition: background-color 0.2s ease;
    }

    .sortable-header:hover {
        background-color: var(--surface-raised);
    }

    .sortable-header:focus-visible {
        outline: var(--stroke-rule) solid var(--focus-ring);
        outline-offset: -2px;
    }

    :global(.character-row) {
        cursor: pointer;
        transition: background-color 0.2s ease;
    }

    :global(.character-row:hover) {
        background-color: var(--surface-raised);
    }

    .character-online-indicator {
        display: inline-block;
        width: 12px;
        height: 12px;
        border-radius: 50%;
    }

    .character-online-indicator.online {
        background-color: var(--verdigris);
    }

    .character-online-indicator.idle {
        background-color: var(--amber);
    }

    .character-online-indicator.offline {
        background-color: var(--blood-text);
    }

    :global(.available-yes) {
        color: var(--verdigris);
        font-size: 1.2rem;
    }

    :global(.available-no) {
        color: var(--blood-text);
        font-size: 1.2rem;
    }

    .pagination-container {
        flex-wrap: wrap;
        gap: 1rem;
    }

    .pagination-info {
        color: var(--ink-muted);
        font-size: 0.9rem;
    }

    @media (max-width: 768px) {
        .controls-row {
            flex-direction: column;
            align-items: stretch;
        }

        :global(.search-group) {
            max-width: 100%;
        }

        .pagination-container {
            flex-direction: column;
            align-items: center;
            text-align: center;
        }
    }
</style>
