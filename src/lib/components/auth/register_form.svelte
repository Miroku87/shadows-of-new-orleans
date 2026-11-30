<script lang="ts">
    import { Form, FormGroup, Input, Button, Alert, Icon } from "@sveltestrap/sveltestrap";
    import type { RegistrationRequest, RegistrationResponse } from "$lib/types/auth";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";

    /** Opens the rules modal */
    const openRulesModal = () => {
        modalsManager.openModal("rules", "lg").catch(() => {});
    };

    export interface RegisterFormProps {
        onRegisterSuccess?: () => void;
    }
    const { onRegisterSuccess }: RegisterFormProps = $props();

    let form_state = $state({
        email: "",
        password: "",
        confirm_password: "",
        character_name: "",
        rules_accepted: false,
        age_accepted: false
    });

    let is_loading = $state(false);
    let error_message = $state("");
    let success_message = $state("");
    let requires_verification = $state(false);

    /**
     * Handles user registration with validation and API call
     */
    const handleRegister = async () => {
        error_message = "";

        console.log($state.snapshot(form_state));

        // Client-side validation
        if (
            !form_state.email ||
            !form_state.password ||
            !form_state.confirm_password ||
            !form_state.character_name
        ) {
            error_message = "Tutti i campi sono obbligatori";
            return;
        }

        if (form_state.password !== form_state.confirm_password) {
            error_message = "Le password non coincidono";
            return;
        }

        if (form_state.password.length < 8) {
            error_message = "La password deve essere di almeno 8 caratteri";
            return;
        }

        if (!form_state.rules_accepted) {
            error_message = "Devi accettare il regolamento";
            return;
        }

        if (!form_state.age_accepted) {
            error_message = "Devi confermare di avere più di 18 anni";
            return;
        }

        is_loading = true;

        try {
            const registration_data: RegistrationRequest = {
                email: form_state.email,
                password: form_state.password,
                character_name: form_state.character_name,
                rules_accepted: form_state.rules_accepted,
                age_accepted: form_state.age_accepted
            };

            const response = await fetch("/api/auth/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(registration_data)
            });

            const result: RegistrationResponse = await response.json();

            if (result.success) {
                success_message = result.message || "Registrazione completata con successo";
                requires_verification = result.requires_verification ?? false;

                // If no verification required, call onRegisterSuccess after a delay
                if (!requires_verification) {
                    setTimeout(() => {
                        onRegisterSuccess?.();
                    }, 2000);
                }
            } else {
                error_message = result.message || "Errore durante la registrazione";
            }
        } catch (err) {
            error_message = "Errore di connessione. Riprova più tardi.";
            console.error("Registration error:", err);
        } finally {
            is_loading = false;
        }
    };
</script>

<Form>
    {#if success_message}
        <Alert color="success">
            {success_message}
            {#if requires_verification}
                <div class="mt-2">
                    <small>Ricorda di controllare anche la cartella spam!</small>
                </div>
            {/if}
        </Alert>
    {/if}

    {#if error_message}
        <Alert color="danger">{error_message}</Alert>
    {/if}

    <FormGroup>
        <Input type="email" placeholder="Email" bind:value={form_state.email} />
    </FormGroup>

    <FormGroup>
        <Input type="password" placeholder="Password" bind:value={form_state.password} />
    </FormGroup>

    <FormGroup>
        <Input
            type="password"
            placeholder="Conferma Password"
            bind:value={form_state.confirm_password} />
    </FormGroup>

    <FormGroup>
        <Input type="text" placeholder="Nome Personaggio" bind:value={form_state.character_name} />
    </FormGroup>

    <FormGroup>
        <div class="form-check">
            <input
                class="form-check-input"
                type="checkbox"
                id="rules-checkbox"
                bind:checked={form_state.rules_accepted}
            />
            <label class="form-check-label" for="rules-checkbox">
                Ho letto e accetto il <button type="button" class="rules-link" onclick={openRulesModal}>regolamento</button>
            </label>
        </div>
    </FormGroup>

    <FormGroup>
        <Input
            type="checkbox"
            label="Ho più di 18 anni"
            bind:checked={form_state.age_accepted} />
    </FormGroup>

    <Button color="primary" onclick={handleRegister} disabled={is_loading}>
        <Icon name={is_loading ? "arrow-clockwise" : "person-plus"} />
        {is_loading ? "Registering..." : "Register"}
    </Button>
</Form>

<style>
    .rules-link {
        background: none;
        border: none;
        padding: 0;
        color: var(--bs-link-color);
        text-decoration: underline;
        cursor: pointer;
        font-size: inherit;
        font-family: inherit;
    }

    .rules-link:hover {
        color: var(--bs-link-hover-color);
    }
</style>
