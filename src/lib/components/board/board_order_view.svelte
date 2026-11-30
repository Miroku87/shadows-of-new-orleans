<script lang="ts">
    import { DragDropProvider } from '@dnd-kit-svelte/svelte';
    import { useSortable } from '@dnd-kit-svelte/svelte/sortable';
    import { PointerSensor, PointerActivationConstraints } from '@dnd-kit/dom';
    import { Button } from '@sveltestrap/sveltestrap';

    interface OrderItem {
        id: number;
        title: string;
    }

    interface Props {
        items: OrderItem[];
        onsave: (ordered_ids: number[]) => void;
        oncancel: () => void;
    }

    const { items, onsave, oncancel }: Props = $props();

    let ordered_items: OrderItem[] = $state([]);
    let is_initialized = $state(false);

    /** Initialize items from props once */
    $effect(() => {
        if (is_initialized) return;
        is_initialized = true;
        ordered_items = [...items];
    });
    let is_saving = $state(false);

    const sensors = [
        PointerSensor.configure({
            activationConstraints: [
                new PointerActivationConstraints.Delay({
                    value: 0,
                    tolerance: { x: 5, y: 5 }
                })
            ]
        })
    ];

    /** Handle drag over to reorder items */
    const handleDragOver = (event: Record<string, unknown>) => {
        const operation = event.operation as { source: { id: unknown }; target: { id: unknown } | null };
        const { source, target } = operation;

        if (!target || source.id === target.id) return;

        const old_index = ordered_items.findIndex(item => item.id.toString() === source.id);
        const new_index = ordered_items.findIndex(item => item.id.toString() === target.id);

        if (old_index === -1 || new_index === -1) return;

        const new_items = [...ordered_items];
        [new_items[old_index], new_items[new_index]] = [new_items[new_index], new_items[old_index]];
        ordered_items = new_items;
    };

    /** Save the new order */
    const handleSave = async () => {
        is_saving = true;
        const ordered_ids = ordered_items.map(item => item.id);
        await onsave(ordered_ids);
        is_saving = false;
    };
</script>

<div class="order-view">
    <h5>Riordina Elementi</h5>
    <p class="order-hint">
        Trascina gli elementi per riordinarli.
    </p>

    <DragDropProvider {sensors} onDragOver={handleDragOver}>
        <div class="order-list">
            {#each ordered_items as item, index (item.id)}
                {@const sortable = useSortable({
                    id: () => item.id.toString(),
                    index: () => index,
                    disabled: () => false
                })}
                <div
                    class="order-item"
                    class:dragging={sortable.isDragging.current}
                    {@attach sortable.ref}
                >
                    <span class="drag-handle">&#9776;</span>
                    <span class="item-index">{index + 1}.</span>
                    <span class="item-title">{item.title}</span>
                </div>
            {/each}
        </div>
    </DragDropProvider>

    <div class="order-actions">
        <Button color="secondary" outline onclick={oncancel}>Annulla</Button>
        <Button color="primary" onclick={handleSave} disabled={is_saving}>
            {is_saving ? 'Salvataggio...' : 'Salva Ordine'}
        </Button>
    </div>
</div>

<style>
    .order-view h5 {
        margin-bottom: 0.25rem;
    }

    .order-hint {
        color: var(--bs-secondary);
        font-size: 0.85rem;
        margin-bottom: 1rem;
    }

    .order-list {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        margin-bottom: 1rem;
    }

    .order-item {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.6rem 0.75rem;
        background-color: var(--bs-body-bg);
        border: 1px solid var(--bs-border-color);
        border-radius: 0.375rem;
        cursor: grab;
        user-select: none;
        transition: box-shadow 0.15s, opacity 0.15s;
    }

    .order-item:active {
        cursor: grabbing;
    }

    .order-item.dragging {
        opacity: 0.7;
        z-index: 1000;
        box-shadow: var(--shadow-panel);
    }

    .drag-handle {
        color: var(--bs-secondary);
        font-size: 1rem;
        cursor: grab;
    }

    .item-index {
        color: var(--bs-secondary);
        font-weight: 600;
        min-width: 1.5rem;
    }

    .item-title {
        flex: 1;
    }

    .order-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
    }
</style>
