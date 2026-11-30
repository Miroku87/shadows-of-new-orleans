<script lang="ts">
    import { goto } from "$app/navigation";
    import { page } from "$app/state";
    import type { VerifyEmailResponse } from "$lib/types/auth";
    import { Button, Spinner, Alert } from "@sveltestrap/sveltestrap";
    import Frame from "$components/ui/frame.svelte";

    let loading = $state(true);
    let success = $state(false);
    let error_message = $state("");
    let verification_started = $state(false);

    // Verify email using $effect to run immediately
    $effect(() => {
        if (!verification_started) {
            verification_started = true;
            verifyEmail();
        }
    });

    const verifyEmail = async () => {
        const token = page.url.searchParams.get("token");

        if (!token) {
            error_message = "Token mancante nell'URL";
            loading = false;
            return;
        }

        try {
            const url = `/api/auth/verify-email?token=${encodeURIComponent(token)}`;
            const response = await fetch(url);
            const data: VerifyEmailResponse = await response.json();

            if (data.success) {
                success = true;
            } else {
                error_message = data.message || "Errore durante la verifica";
            }
        } catch (error) {
            console.error("[VerifyEmail] Error:", error);
            error_message = "Errore di connessione al server";
        } finally {
            loading = false;
        }
    };

    const goToLogin = () => {
        goto("/");
    };
</script>

<div class="verify-email-container">
    <h1 class="verify-email-logo">
        <img src="/ui/logo/logo-ivory.svg" alt="Shadows of New Orleans" />
    </h1>
    <Frame class="verify-email-frame">
        <h2 class="text-center mb-4">Verifica Email</h2>

        {#if loading}
            <div class="text-center">
                <Spinner />
                <p class="mt-3">Verifica in corso...</p>
            </div>
        {:else if success}
            <Alert color="success" class="text-center">
                <h4 class="alert-heading">Email verificata con successo!</h4>
                <p>Ora puoi effettuare il login e iniziare a giocare.</p>
            </Alert>
            <div class="text-center mt-4">
                <Button color="primary" onclick={goToLogin}>Vai al Login</Button>
            </div>
        {:else}
            <Alert color="danger" class="text-center">
                <h4 class="alert-heading">Verifica fallita</h4>
                <p>{error_message}</p>
            </Alert>
            <div class="text-center mt-4">
                <Button color="secondary" onclick={goToLogin}>Torna alla Homepage</Button>
            </div>
        {/if}
    </Frame>
</div>

<style>
    .verify-email-container {
        min-height: 100dvh;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: var(--space-5);
        padding: var(--space-4);
    }

    .verify-email-logo img {
        width: min(320px, 100%);
        height: auto;
    }

    .verify-email-container :global(.verify-email-frame) {
        width: min(500px, 100%);
    }
</style>
