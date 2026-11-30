<script lang="ts">
    import type { LocationMasterNote } from "$lib/types/chat";
    import { getInputDate, getInputTime } from "$lib/utils/dates";
    import { Button, Col, FormGroup, Icon, Input, Row, Tooltip } from "@sveltestrap/sveltestrap";

    interface Props {
        note: LocationMasterNote;
        onremove?: () => void;
    }

    const { note = $bindable(), onremove }: Props = $props();
    let set_expiry_date = $derived(note.expires_at !== null);
    let start_date = $state(getInputDate(note.starts_at));
    let start_time = $state(getInputTime(note.starts_at));
    let expires_at_date: string | null = $state(
        note.expires_at ? getInputDate(note.expires_at) : null
    );
    let expires_at_time: string | null = $state(
        note.expires_at ? getInputTime(note.expires_at) : null
    );

    const stopNow = () => {
        setExpiryDate();
        set_expiry_date = true;
    };

    const toggleExpiryDate = () => {
        set_expiry_date = !set_expiry_date;
    };

    const setExpiryDate = () => {
        note.expires_at = new Date();
        expires_at_date = getInputDate(note.expires_at || new Date());
        expires_at_time = getInputTime(note.expires_at || new Date());
    };

    $effect(() => {
        note.starts_at = new Date(`${start_date} ${start_time}`);
    });

    $effect(() => {
        note.expires_at = expires_at_date
            ? new Date(`${expires_at_date} ${expires_at_time}`)
            : null;
    });
</script>

<Row class="mt-3">
    <Col md="6">
        <Input type="textarea" name="note-{note.id}" bind:value={note.note} rows={5} />
    </Col>
    <Col md="2">
        <FormGroup floating label="Data di inizio">
            <Input type="date" name="start-date-{note.id}" bind:value={start_date} />
        </FormGroup>
        <FormGroup floating label="Ora di inizio">
            <Input type="time" name="start-time-{note.id}" bind:value={start_time} />
        </FormGroup>
    </Col>
    <Col md="2">
        {#if set_expiry_date}
            <FormGroup floating label="Data di fine" class="flex-grow-1">
                <Input type="date" name="expires-at-date-{note.id}" bind:value={expires_at_date} />
            </FormGroup>
            <FormGroup floating label="Ora di fine" class="flex-grow-1">
                <Input type="time" name="expires-at-time-{note.id}" bind:value={expires_at_time} />
            </FormGroup>
        {:else}
            <div
                class="h-100 d-flex flex-column align-items-center justify-content-center text-center">
                Nessuna fine impostata
            </div>
        {/if}
    </Col>
    <Col md="2" class="d-flex flex-column align-items-center gap-2">
        {#if set_expiry_date}
            <Button
                id="remove-end-btn-{note.id}"
                color="danger"
                class="crossed-out"
                onclick={toggleExpiryDate}>
                <Icon name="stopwatch" />
                <span class="visually-hidden">Togli</span>
            </Button>
            <Tooltip target="remove-end-btn-{note.id}">Rimuovi data di fine</Tooltip>
        {:else}
            <Button id="add-end-btn-{note.id}" color="primary" onclick={toggleExpiryDate}>
                <Icon name="stopwatch" />
                <span class="visually-hidden">Aggiungi Fine</span>
            </Button>
            <Tooltip target="add-end-btn-{note.id}">Aggiungi data di fine</Tooltip>
        {/if}
        <Button id="stop-btn-{note.id}" color="warning" class="flex-grow-1-" onclick={stopNow}>
            <Icon name="sign-stop-fill" />
            <span class="visually-hidden">Ferma adesso</span>
        </Button>
        <Tooltip target="stop-btn-{note.id}">Ferma adesso</Tooltip>
        {#if onremove}
            <Button class="flex-grow-1-" color="danger" outline onclick={onremove}>
                <Icon name="trash-fill" />
            </Button>
        {/if}
    </Col>
</Row>

<style>
    :global(.crossed-out) {
        position: relative;
    }

    :global(.crossed-out::before) {
        content: "";
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        border-top: 1px solid white; /* o il colore che preferisci */
        transform: translateY(50%) scaleX(0.7);
        transform-origin: center;
    }

    .visually-hidden {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
    }
</style>
