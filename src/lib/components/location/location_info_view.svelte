<script lang="ts">
    import {
        Accordion,
        AccordionItem,
        Button,
        Card,
        CardBody,
        CardHeader,
        Col,
        Icon,
        Row
    } from "@sveltestrap/sveltestrap";
    import type { Location } from "$lib/types/locations";
    import { asset } from "$app/paths";
    import type { Asset } from "$app/types";

    interface Props {
        location: Location;
    }

    const { location }: Props = $props();

    let is_expanded = $state(false);
    let image_element: HTMLImageElement | null = $state(null);
    let container_element: HTMLDivElement | null = $state(null);
    let full_height = $state(0);
    let location_image_url = $derived(
        location.image_url ? location.image_url : "/ui/icons/landscape-placeholder.svg"
    );

    const handleImageLoad = () => {
        if (!image_element) return;
        if (!container_element) return;

        full_height =
            image_element.naturalHeight *
            (container_element.clientWidth / image_element.naturalWidth);
    };

    const toggleExpand = () => {
        is_expanded = !is_expanded;
    };
</script>

<div
    class="image-container"
    class:expanded={is_expanded}
    bind:this={container_element}
    style:--full-height={full_height ? `${full_height}px` : "auto"}>
    <img
        bind:this={image_element}
        alt={location.name}
        src={asset(location_image_url as Asset)}
        onload={handleImageLoad} />
    <Button
        class="btn-icon expand-button"
        onclick={toggleExpand}
        aria-label={is_expanded ? "Comprimi immagine" : "Espandi immagine"}>
        {#if is_expanded}
            <Icon name="arrows-angle-contract" />
        {:else}
            <Icon name="arrows-angle-expand" />
        {/if}
    </Button>
</div>
{#snippet eventsContent()}
    {#if !location.master_notes || location.master_notes.length === 0}
        Nessun evento in corso.
    {:else}
        {#each location.master_notes as note, i}
            <Card class={i !== 0 ? "mt-2" : ""}>
                <CardBody>
                    {note.note}
                </CardBody>
            </Card>
        {/each}
    {/if}
{/snippet}

<!-- Desktop: side by side -->
<Row class="mt-3 d-none d-md-flex">
    <Col md="6">
        <Card>
            <CardHeader>Descrizione</CardHeader>
            <CardBody>
                {location.description}
            </CardBody>
        </Card>
    </Col>
    <Col md="6">
        <Card>
            <CardHeader>Eventi in corso</CardHeader>
            <CardBody>
                {@render eventsContent()}
            </CardBody>
        </Card>
    </Col>
</Row>

<!-- Mobile: accordion -->
<div class="d-md-none mt-3">
    <Accordion>
        <AccordionItem header="Descrizione">
            {location.description}
        </AccordionItem>
        <AccordionItem active header="Eventi in corso">
            {@render eventsContent()}
        </AccordionItem>
    </Accordion>
</div>

<style>
    .image-container {
        position: relative;
        height: 20dvh;
        transition: height 0.3s ease-in-out;
        overflow: hidden;
        margin-bottom: 1rem;
    }

    .image-container.expanded {
        height: var(--full-height);
    }

    .image-container.expanded img {
        height: var(--full-height);
        object-fit: contain;
    }

    .image-container img {
        height: 100%;
        width: 100%;
        object-fit: cover;
        object-position: center;
        transition: all 0.3s ease-in-out;
    }

    /* The medallion look comes from .btn-icon; here it is only placed over the photo. */
    :global(.location-info .expand-button) {
        position: absolute;
        bottom: var(--space-2);
        right: var(--space-2);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10;
    }

</style>
