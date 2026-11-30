<script lang="ts">
    import { Badge, Button, Icon } from "@sveltestrap/sveltestrap";
    import { boardManager } from "$lib/managers/board_manager.svelte";
    import type { BoardSectionResponse } from "$lib/types/board";
    import Tooltip from "$components/ui/tooltip.svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";

    const manager = $derived({
        sections: boardManager.sections,
        is_loading: boardManager.is_loading
    });

    const is_privileged = $derived(boardManager.isPrivileged());

    /** Toggle notification for a section */
    const handleToggleNotification = async (section: BoardSectionResponse, event: Event) => {
        event.stopPropagation();
        await boardManager.toggleSectionNotifications(section.id, !section.notifications_enabled);
    };

    /** Navigate to section detail */
    const handleSectionClick = (section: BoardSectionResponse) => {
        boardManager.showSectionDetail(section);
    };

    /** Toggle read/unread status for all threads in a section */
    const handleToggleReadStatus = async (section: BoardSectionResponse, event: Event) => {
        event.stopPropagation();
        if (section.unread_count > 0) {
            await boardManager.markSectionRead(section.id);
        } else {
            await boardManager.markSectionUnread(section.id);
        }
    };

    /** Delete section with confirmation */
    const handleDeleteSection = async (section: BoardSectionResponse, event: Event) => {
        event.stopPropagation();

        try {
            await modalsManager.openModal("confirmation", "sm", {
                message: `Eliminare la sezione "${section.title}"? Questa azione eliminerà anche tutte le sottosezioni e i thread contenuti.`
            });
        } catch (e) {
            return;
        }

        await boardManager.deleteSection(section.id);
    };
</script>

<div class="board-main" class:loading={manager.is_loading}>
    {#if is_privileged}
        <div class="board-actions">
            <Button color="primary" size="sm" onclick={() => boardManager.showCreateSection()}>
                Nuova Sezione
            </Button>
            {#if manager.sections.length > 1}
                <Button
                    id="macro-order-btn"
                    color="secondary"
                    size="sm"
                    class="btn-icon"
                    outline
                    onclick={() => boardManager.showOrderMacrosections()}>
                    <Icon name="arrows-move" />
                </Button>
                <Tooltip target="macro-order-btn" placement="top" content="Riordina Macrosezioni" />
            {/if}
        </div>
    {/if}

    {#if manager.sections.length === 0 && !manager.is_loading}
        <div class="board-empty">
            <p>Nessuna sezione presente nella bacheca.</p>
        </div>
    {/if}

    {#each manager.sections as macrosection (macrosection.id)}
        <div class="macrosection">
            <div class="macrosection-header">
                <div class="macrosection-title-row">
                    <h5 class="macrosection-title">{macrosection.title}</h5>
                    {#if macrosection.unread_count > 0}
                        <Badge color="primary">
                            {boardManager.formatUnreadCount(macrosection.unread_count)}
                        </Badge>
                    {/if}
                </div>
                <div class="macrosection-actions">
                    <Button
                        id="macro-notif-{macrosection.id}"
                        size="sm"
                        class="btn-icon"
                        color="light"
                        outline
                        onclick={(e: MouseEvent) => handleToggleNotification(macrosection, e)}
                        aria-label={macrosection.notifications_enabled
                            ? "Disattiva notifiche sezione"
                            : "Attiva notifiche sezione"}>
                        {#if macrosection.notifications_enabled}<Icon
                                name="bell-fill" />{:else}<Icon name="bell-slash-fill" />{/if}
                    </Button>
                    <Tooltip
                        target="macro-notif-{macrosection.id}"
                        placement="top"
                        content={macrosection.notifications_enabled
                            ? "Disattiva notifiche"
                            : "Attiva notifiche"} />
                    <Button
                        id="macro-read-{macrosection.id}"
                        size="sm"
                        class="btn-icon"
                        color="light"
                        outline
                        onclick={(e: MouseEvent) => handleToggleReadStatus(macrosection, e)}
                        aria-label={macrosection.unread_count > 0
                            ? "Segna tutti come letti"
                            : "Segna tutti come non letti"}>
                        {#if macrosection.unread_count > 0}
                            <Icon name="envelope-fill" />
                        {:else}
                            <Icon name="envelope-open-fill" />
                        {/if}
                    </Button>
                    <Tooltip
                        target="macro-read-{macrosection.id}"
                        placement="top"
                        content={macrosection.unread_count > 0
                            ? "Segna come letti"
                            : "Segna come non letti"} />
                    {#if is_privileged}
                        <Button
                            id="macro-edit-{macrosection.id}"
                            size="sm"
                            class="btn-icon"
                            color="light"
                            onclick={() => boardManager.showEditSection(macrosection)}>
                            <Icon name="pencil-fill" />
                        </Button>
                        <Tooltip
                            target="macro-edit-{macrosection.id}"
                            placement="top"
                            content="Modifica" />
                        <Button
                            id="macro-add-{macrosection.id}"
                            size="sm"
                            class="btn-icon"
                            color="light"
                            onclick={() => boardManager.showCreateSection(macrosection)}>
                            <Icon name="folder-plus" />
                        </Button>
                        <Tooltip
                            target="macro-add-{macrosection.id}"
                            placement="top"
                            content="Nuova Sottosezione" />
                        {#if macrosection.subsections && macrosection.subsections.length > 1}
                            <Button
                                id="macro-order-btn-{macrosection.id}"
                                size="sm"
                                class="btn-icon"
                                color="light"
                                onclick={() => boardManager.showOrderSubsections(macrosection)}>
                                <Icon name="arrows-move" />
                            </Button>
                            <Tooltip
                                target="macro-order-btn-{macrosection.id}"
                                placement="top"
                                content="Riordina Sottosezioni" />
                        {/if}
                        <Button
                            id="macro-del-{macrosection.id}"
                            size="sm"
                            class="btn-icon"
                            color="danger"
                            outline
                            onclick={(e: MouseEvent) => handleDeleteSection(macrosection, e)}>
                            <Icon name="trash-fill" />
                        </Button>
                        <Tooltip
                            target="macro-del-{macrosection.id}"
                            placement="top"
                            content="Elimina" />
                    {/if}
                </div>
            </div>

            <div class="subsections-list">
                {#if macrosection.subsections && macrosection.subsections.length > 0}
                    {#each macrosection.subsections as subsection (subsection.id)}
                        <!-- svelte-ignore a11y_no_static_element_interactions -->
                        <div
                            class="subsection-item"
                            onclick={() => handleSectionClick(subsection)}
                            onkeydown={(e: KeyboardEvent) => {
                                if (e.key === "Enter") handleSectionClick(subsection);
                            }}
                            role="button"
                            tabindex="0"
                            aria-label="Apri sezione {subsection.title}">
                            <div class="subsection-info">
                                <span class="subsection-title">{subsection.title}</span>
                                {#if subsection.thread_count !== undefined}
                                    <small class="subsection-meta">
                                        {subsection.thread_count} thread
                                    </small>
                                {/if}
                            </div>
                            <div class="subsection-right">
                                {#if subsection.unread_count > 0}
                                    <Badge color="primary">
                                        {boardManager.formatUnreadCount(subsection.unread_count)}
                                    </Badge>
                                {/if}
                                <Button
                                    id="sub-notif-{subsection.id}"
                                    size="sm"
                                    class="btn-icon"
                                    color="light"
                                    outline
                                    onclick={(e: MouseEvent) =>
                                        handleToggleNotification(subsection, e)}
                                    aria-label={subsection.notifications_enabled
                                        ? "Disattiva notifiche"
                                        : "Attiva notifiche"}>
                                    {#if subsection.notifications_enabled}<Icon
                                            name="bell-fill" />{:else}<Icon
                                            name="bell-slash-fill" />{/if}
                                </Button>
                                <Tooltip
                                    target="sub-notif-{subsection.id}"
                                    placement="top"
                                    content={subsection.notifications_enabled
                                        ? "Disattiva notifiche"
                                        : "Attiva notifiche"} />
                                <Button
                                    id="sub-read-{subsection.id}"
                                    size="sm"
                                    class="btn-icon"
                                    color="light"
                                    outline
                                    onclick={(e: MouseEvent) =>
                                        handleToggleReadStatus(subsection, e)}
                                    aria-label={subsection.unread_count > 0
                                        ? "Segna tutti come letti"
                                        : "Segna tutti come non letti"}>
                                    {#if subsection.unread_count > 0}
                                        <Icon name="envelope-fill" />
                                    {:else}
                                        <Icon name="envelope-open-fill" />
                                    {/if}
                                </Button>
                                <Tooltip
                                    target="sub-read-{subsection.id}"
                                    placement="top"
                                    content={subsection.unread_count > 0
                                        ? "Segna come letti"
                                        : "Segna come non letti"} />
                                {#if is_privileged}
                                    <button
                                        id="sub-edit-{subsection.id}"
                                        class="btn btn-icon btn-sm btn-light"
                                        onclick={(e: MouseEvent) => {
                                            e.stopPropagation();
                                            boardManager.showEditSection(subsection);
                                        }}>
                                        <Icon name="pencil-fill" />
                                    </button>
                                    <Tooltip
                                        target="sub-edit-{subsection.id}"
                                        placement="top"
                                        content="Modifica" />
                                    <button
                                        id="sub-del-{subsection.id}"
                                        class="btn btn-icon btn-sm btn-outline-danger"
                                        onclick={(e: MouseEvent) =>
                                            handleDeleteSection(subsection, e)}>
                                        <Icon name="trash-fill" />
                                    </button>
                                    <Tooltip
                                        target="sub-del-{subsection.id}"
                                        placement="top"
                                        content="Elimina" />
                                {/if}
                            </div>
                        </div>
                    {/each}
                {:else}
                    <div class="subsection-empty">
                        <small>Nessuna sottosezione</small>
                    </div>
                {/if}
            </div>
        </div>
    {/each}
</div>

<style>
    .board-main {
        transition: opacity 0.2s;
    }

    .board-main.loading {
        opacity: 0.6;
        pointer-events: none;
    }

    .board-actions {
        display: flex;
        gap: 0.5rem;
        margin-bottom: 1rem;
    }

    .board-empty {
        text-align: center;
        padding: 2rem;
        color: var(--bs-secondary);
    }

    .macrosection {
        margin-bottom: 1rem;
        border: 1px solid var(--bs-border-color);
        border-radius: 0.375rem;
        overflow: hidden;
    }

    .macrosection-header {
        padding: 0.75rem 1rem;
        background-color: var(--bs-tertiary-bg);
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.5rem;
        flex-wrap: wrap;
    }

    .macrosection-title-row {
        display: flex;
        align-items: center;
        gap: 0.5rem;
    }

    .macrosection-title {
        margin: 0;
        font-size: 1rem;
    }

    .macrosection-actions {
        display: flex;
        gap: 0.25rem;
        flex-wrap: wrap;
    }

    .subsections-list {
        display: flex;
        flex-direction: column;
    }

    .subsection-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0.6rem 1rem;
        border-top: 1px solid var(--bs-border-color);
        cursor: pointer;
        transition: background-color 0.15s;
        background: none;
        border-left: none;
        border-right: none;
        border-bottom: none;
        text-align: left;
        width: 100%;
        font-size: inherit;
    }

    .subsection-item:hover {
        background-color: var(--bs-tertiary-bg);
    }

    .subsection-info {
        display: flex;
        flex-direction: column;
    }

    .subsection-title {
        font-weight: 500;
    }

    .subsection-meta {
        color: var(--bs-secondary);
    }

    .subsection-right {
        display: flex;
        align-items: center;
        gap: 0.5rem;
    }

    .subsection-empty {
        padding: 0.6rem 1rem;
        border-top: 1px solid var(--bs-border-color);
        color: var(--bs-secondary);
        text-align: center;
    }
</style>
