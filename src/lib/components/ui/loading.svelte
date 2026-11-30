<script lang="ts">
    import { Container, Spinner } from "@sveltestrap/sveltestrap";

    interface Props {
        class?: string;
    }

    let { class: className = "" }: Props = $props();
</script>

<Container fluid class="{className} p-0 min-h-100 d-flex justify-content-center align-items-center">
    <Spinner />
</Container>
