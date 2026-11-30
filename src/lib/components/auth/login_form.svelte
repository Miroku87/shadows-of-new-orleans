<script lang="ts">
    import type { LoginRequest } from "$lib/types/auth";
    import type { LoginLockPublicInfo } from "$lib/types/admin";
    import { Form, FormGroup, Input, Button, Alert, Icon } from "@sveltestrap/sveltestrap";
    import { invalidateAll } from "$app/navigation";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import { formatDateTimeIT } from "$lib/utils/dates";
    import { onMount } from "svelte";

    export interface LoginFormProps {
        onLoginSuccess?: () => void;
        onRegisterClicked?: () => void;
    }

    const { onLoginSuccess, onRegisterClicked }: LoginFormProps = $props();

    let is_loading = $state(false);
    let error_message = $state("");
    let is_verification_error = $state(false);
    let show_resend_form = $state(false);
    let resend_loading = $state(false);
    let resend_success = $state(false);
    let lock_info: LoginLockPublicInfo | null = $state(null);

    /**
     * Computes the lock warning message based on lock state
     */
    let lock_warning = $derived.by(() => {
        if (!lock_info) return null;

        if (lock_info.is_locked) {
            const reopen_text = lock_info.reopen_at
                ? ` Riapertura prevista: ${formatDateTimeIT(lock_info.reopen_at)}.`
                : " La chiusura è a tempo indeterminato.";
            return {
                color: "danger" as const,
                message: `Il login è attualmente chiuso.${reopen_text}`
            };
        }

        // Lock is scheduled but not yet active
        if (lock_info.start_at) {
            const reopen_text = lock_info.reopen_at
                ? ` fino al ${formatDateTimeIT(lock_info.reopen_at)}`
                : "";
            return {
                color: "warning" as const,
                message: `In data ${formatDateTimeIT(lock_info.start_at)} il login sarà chiuso${reopen_text}.`
            };
        }

        return null;
    });

    /**
     * Fetches login lock status on mount
     */
    const fetchLockStatus = async () => {
        try {
            const response = await fetch("/api/admin/login-lock/status");
            if (response.ok) {
                lock_info = await response.json();
            }
        } catch (err) {
            console.error("[LoginForm] Error fetching lock status:", err);
        }
    };

    onMount(() => {
        fetchLockStatus();
    });

    let form_state: LoginRequest = $state({
        email: "",
        password: ""
    });

    const handleLogin = async () => {
        is_loading = true;
        error_message = "";
        is_verification_error = false;
        show_resend_form = false;

        if (!form_state.email || !form_state.password) {
            error_message = "Inserisci email e password";
            is_loading = false;
            return;
        }

        try {
            const response = await fetch("/api/auth/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: form_state.email,
                    password: form_state.password
                }),
                credentials: "include"
            });

            // Login locked
            if (response.status === 423) {
                const lock_data = await response.json();
                const reopen_at = lock_data.reopen_at;
                if (reopen_at) {
                    error_message = `Il login è temporaneamente chiuso. Riapertura prevista: ${formatDateTimeIT(reopen_at)}.`;
                } else {
                    error_message = "Il login è temporaneamente chiuso a tempo indeterminato.";
                }
                is_loading = false;
                return;
            }

            if (response.status === 403) {
                // Email not verified
                const error_data = await response.json();
                error_message =
                    error_data.message ||
                    error_data.body?.message ||
                    "Email non verificata. Controlla la tua casella di posta (anche spam) per il link di verifica.";
                is_verification_error = true;
                is_loading = false;
                return;
            }

            const data = await response.json();
            if (!data.success) {
                error_message = "Dati di accesso non validi";
                is_loading = false;
                return;
            }

            await invalidateAll();
            onLoginSuccess?.();
        } catch (err) {
            error_message = "Dati di accesso non validi";
        } finally {
            is_loading = false;
        }
    };

    const handleResendVerification = async () => {
        resend_loading = true;
        resend_success = false;

        try {
            const response = await fetch("/api/auth/resend-verification", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: form_state.email
                })
            });

            const data = await response.json();
            if (data.success) {
                resend_success = true;
            } else {
                error_message = data.message || "Errore durante l'invio dell'email";
            }
        } catch (err) {
            console.error("[LoginForm] Error resending verification:", err);
            error_message = "Errore durante l'invio dell'email";
        } finally {
            resend_loading = false;
        }
    };

    const handleForgotPassword = async () => {
        try {
            await modalsManager.openModal("forgot_password", "sm");
        } catch {
            // Modal was cancelled, do nothing
        }
    };
</script>

<Form>
    {#if lock_warning}
        <Alert color={lock_warning.color}>
            {lock_warning.message}
        </Alert>
    {/if}

    {#if error_message}
        <Alert color="danger">
            {error_message}
            {#if is_verification_error}
                <div class="mt-2">
                    <button
                        type="button"
                        class="btn btn-link btn-sm p-0 resend-link"
                        onclick={() => (show_resend_form = !show_resend_form)}>
                        Non hai ricevuto l'email di verifica? Clicca qui per reinviarla
                    </button>
                </div>
            {/if}
        </Alert>
    {/if}

    {#if show_resend_form}
        <Alert color="info">
            {#if resend_success}
                <p class="mb-0">
                    Email di verifica inviata! Controlla la tua casella di posta (anche spam).
                </p>
            {:else}
                <p class="mb-2">
                    Reinvia l'email di verifica a: <strong>{form_state.email}</strong>
                </p>
                <Button
                    color="primary"
                    size="sm"
                    onclick={handleResendVerification}
                    disabled={resend_loading}>
                    {resend_loading ? "Invio..." : "Reinvia Email"}
                </Button>
            {/if}
        </Alert>
    {/if}

    <FormGroup>
        <Input type="email" placeholder="Email" bind:value={form_state.email} />
    </FormGroup>

    <FormGroup>
        <Input type="password" placeholder="Password" bind:value={form_state.password} />
        <div class="text-end mt-1">
            <button
                type="button"
                class="btn btn-link btn-sm p-0 forgot-password-link"
                onclick={handleForgotPassword}>
                Password dimenticata?
            </button>
        </div>
    </FormGroup>
    <div class="d-flex flex-column gap-3">
        <Button color="primary" onclick={handleLogin} disabled={is_loading}>
            <Icon name={is_loading ? "arrow-clockwise" : "box-arrow-in-right"} />
            {is_loading ? "Accesso..." : "Login"}
        </Button>

        <div class="text-center">
            <Button color="link" onclick={() => onRegisterClicked?.()}>
                <Icon name="person-plus" />
                Non hai ancora un PG? Crealo!
            </Button>
        </div>
    </div>
</Form>

<style>
    :global(.login-form) {
        width: 400px;
    }

    .forgot-password-link {
        font-size: 0.875rem;
        text-decoration: none;
        color: var(--ink-muted);
    }

    .forgot-password-link:hover {
        color: var(--gold-light);
        text-decoration: underline;
    }

    .resend-link {
        font-size: 0.875rem;
        text-decoration: none;
        color: var(--link);
    }

    .resend-link:hover {
        color: var(--gilt-shine);
        text-decoration: underline;
    }
</style>
