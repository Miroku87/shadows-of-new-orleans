<script lang="ts">
    import { onMount } from "svelte";
    import {
        Form,
        FormGroup,
        Input,
        Label,
        Button,
        Toast,
        ToastBody,
        Icon,
        Alert
    } from "@sveltestrap/sveltestrap";
    import { invalidateAll } from "$app/navigation";
    import { settingsManager } from "$lib/managers/settings_manager.svelte";
    import { appStateManager } from "$lib/managers/app_state_manager.svelte";
    import { notificationManager } from "$lib/managers/notification_manager.svelte";
    import { toastsManager } from "$lib/managers/toasts_manager.svelte";
    import type { Settings } from "$lib/types/settings";
    import { characterManager } from "$lib/managers/character_manager.svelte";
    import type { PrivateCharacter } from "$lib/types/character";

    let local_settings: Settings = $state({
        chat_notifications_enabled: false,
        messaging_notifications_enabled: false,
        board_notifications_enabled: false,
        font_size: "medium",
        chat_layout: "compact"
    });

    let logged_character: PrivateCharacter | null = $derived(characterManager.getCharacter());
    let available_to_play = $derived(logged_character ? logged_character.available_to_play : false);
    let is_saving = $state(false);
    let show_success_toast = $state(false);
    let save_timeout: ReturnType<typeof setTimeout> | null = null;

    let current_password = $state("");
    let new_password = $state("");
    let confirm_password = $state("");
    let is_changing_password = $state(false);
    let password_error_message = $state("");

    let can_change_password = $derived(
        current_password.length > 0 &&
            new_password.length >= 8 &&
            confirm_password.length >= 8 &&
            new_password === confirm_password &&
            new_password !== current_password
    );

    /**
     * Load settings from manager on mount
     */
    onMount(() => {
        local_settings = { ...settingsManager.getSettings() };
    });

    /**
     * Handle chat notifications toggle with permission check
     */
    const handleChatNotificationsToggle = async () => {
        const enabled = local_settings.chat_notifications_enabled;

        // If enabling and permissions not granted yet, request them immediately
        if (enabled && notificationManager.permission === "default") {
            const result = await notificationManager.requestPermission();
            if (result === "denied") {
                // Disable immediately if denied
                local_settings.chat_notifications_enabled = false;
                toastsManager.showToast(
                    "I permessi per le notifiche sono stati negati. Attivali nelle impostazioni del browser per usare questa funzionalità.",
                    "error"
                );
                return;
            }
        }

        // Trigger normal change handler
        handleChange();
    };

    /**
     * Handle input change - schedule auto-save
     */
    const handleChange = () => {
        show_success_toast = false;

        // Clear existing timeout
        if (save_timeout) {
            clearTimeout(save_timeout);
        }

        // Schedule auto-save after 500ms
        save_timeout = setTimeout(() => {
            saveSettings();
        }, 500);
    };

    const handleAvailableToPlayChange = async () => {
        if (!logged_character) return;

        // TODO: show spinner near the modified settings label
        is_saving = true;
        show_success_toast = false;

        try {
            const response = await fetch(`/api/characters/${logged_character.id}/availability`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ available_to_play: available_to_play }),
                credentials: "include"
            });

            if (!response.ok) {
                const data = await response.json();
                appStateManager.message = {
                    text: data.message || "Errore durante il salvataggio delle impostazioni",
                    type: "error"
                };
                return;
            }

            // Reload layout data
            await invalidateAll();

            // Show success toast
            show_success_toast = true;

            // Hide toast after 3 seconds
            setTimeout(() => {
                show_success_toast = false;
            }, 3000);
        } catch (err) {
            console.error("Error saving settings:", err);
            appStateManager.message = {
                text: "Errore durante il salvataggio delle impostazioni",
                type: "error"
            };
        } finally {
            is_saving = false;
        }
    };

    /**
     * Save settings to API
     */
    const saveSettings = async () => {
        // TODO: show spinner near the modified settings label
        is_saving = true;
        show_success_toast = false;

        try {
            const response = await fetch("/api/settings", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(local_settings),
                credentials: "include"
            });

            if (!response.ok) {
                const data = await response.json();
                appStateManager.message = {
                    text: data.message || "Errore durante il salvataggio delle impostazioni",
                    type: "error"
                };
                return;
            }

            const updated_settings: Settings = await response.json();

            // Update manager
            settingsManager.setSettings(updated_settings);

            // Reload layout data
            await invalidateAll();

            // Show success toast
            show_success_toast = true;

            // Hide toast after 3 seconds
            setTimeout(() => {
                show_success_toast = false;
            }, 3000);
        } catch (err) {
            console.error("Error saving settings:", err);
            appStateManager.message = {
                text: "Errore durante il salvataggio delle impostazioni",
                type: "error"
            };
        } finally {
            is_saving = false;
        }
    };

    /**
     * Reset settings to defaults
     */
    const resetToDefaults = async () => {
        if (!confirm("Sei sicuro di voler ripristinare le impostazioni predefinite?")) {
            return;
        }

        is_saving = true;
        show_success_toast = false;

        try {
            const response = await fetch("/api/settings", {
                method: "DELETE",
                credentials: "include"
            });

            if (!response.ok) {
                const data = await response.json();
                appStateManager.message = {
                    text: data.message || "Errore durante il ripristino delle impostazioni",
                    type: "error"
                };
                return;
            }

            const default_settings: Settings = await response.json();

            // Update local state
            local_settings = { ...default_settings };

            // Update manager
            settingsManager.setSettings(default_settings);

            // Reload layout data
            await invalidateAll();

            // Show success toast
            show_success_toast = true;

            // Hide toast after 3 seconds
            setTimeout(() => {
                show_success_toast = false;
            }, 3000);
        } catch (err) {
            console.error("Error resetting settings:", err);
            appStateManager.message = {
                text: "Errore durante il ripristino delle impostazioni",
                type: "error"
            };
        } finally {
            is_saving = false;
        }
    };

    /**
     * Handle password change
     */
    const handlePasswordChange = async () => {
        if (!can_change_password) return;

        is_changing_password = true;
        password_error_message = "";

        try {
            const response = await fetch("/api/auth/change-password", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    current_password,
                    new_password,
                    confirm_password
                }),
                credentials: "include"
            });

            const data = await response.json();

            if (!response.ok) {
                password_error_message = data.message || "Errore durante il cambio password";
                return;
            }

            current_password = "";
            new_password = "";
            confirm_password = "";

            show_success_toast = true;

            setTimeout(() => {
                show_success_toast = false;
            }, 3000);
        } catch (err) {
            console.error("Error changing password:", err);
            password_error_message = "Errore di rete durante il cambio password";
        } finally {
            is_changing_password = false;
        }
    };
</script>

<div class="settings-container p-4">
    <h4 class="mb-4">
        <Icon name="gear" />
        Impostazioni
    </h4>

    <Form>
        <!-- Game section -->
        <h5 class="mb-3">Gioco</h5>

        <!-- Available To Play switch -->
        <FormGroup>
            <Label for="available-to-play-switch" class="form-check-label">
                <Input
                    type="switch"
                    id="available-to-play-switch"
                    bind:checked={available_to_play}
                    onchange={handleAvailableToPlayChange}
                    disabled={is_saving} />
                Disponibile a giocare
            </Label>
        </FormGroup>

        <hr class="my-4" />

        <!-- Password Change section -->
        <h5 class="mb-3">Sicurezza</h5>

        <!-- Current password -->
        <FormGroup>
            <Label for="current-password">Password attuale</Label>
            <Input
                type="password"
                id="current-password"
                bind:value={current_password}
                placeholder="Inserisci la password attuale"
                disabled={is_changing_password}
                autocomplete="current-password" />
        </FormGroup>

        <!-- New password -->
        <FormGroup>
            <Label for="new-password">Nuova password</Label>
            <Input
                type="password"
                id="new-password"
                bind:value={new_password}
                placeholder="Almeno 8 caratteri"
                disabled={is_changing_password}
                autocomplete="new-password" />
            {#if new_password && new_password.length < 8}
                <small class="text-danger">La password deve essere di almeno 8 caratteri</small>
            {/if}
        </FormGroup>

        <!-- Confirm new password -->
        <FormGroup>
            <Label for="confirm-password">Conferma nuova password</Label>
            <Input
                type="password"
                id="confirm-password"
                bind:value={confirm_password}
                placeholder="Ripeti la nuova password"
                disabled={is_changing_password}
                autocomplete="new-password" />
            {#if confirm_password && new_password !== confirm_password}
                <small class="text-danger">Le password non corrispondono</small>
            {/if}
            {#if new_password && confirm_password && new_password === confirm_password && new_password === current_password}
                <small class="text-danger">
                    La nuova password deve essere diversa da quella attuale
                </small>
            {/if}
        </FormGroup>

        <!-- Change password button -->
        <Button
            color="primary"
            onclick={handlePasswordChange}
            disabled={is_changing_password || !can_change_password}>
            {#if is_changing_password}
                <Icon name="arrow-repeat" class="spin" />
                Cambio password in corso...
            {:else}
                <Icon name="key" />
                Cambia password
            {/if}
        </Button>

        <!-- Error feedback -->
        {#if password_error_message}
            <Alert
                color="danger"
                class="mt-3"
                isOpen={true}
                toggle={() => (password_error_message = "")}>
                <Icon name="exclamation-circle-fill" />
                {password_error_message}
            </Alert>
        {/if}

        <hr class="my-4" />

        <!-- Notifications section -->
        <h5 class="mb-3">Notifiche</h5>

        <!-- Chat notifications switch -->
        <FormGroup>
            <Label for="chat-notifications-switch" class="form-check-label">
                <Input
                    type="switch"
                    id="chat-notifications-switch"
                    bind:checked={local_settings.chat_notifications_enabled}
                    onchange={handleChatNotificationsToggle}
                    disabled={is_saving} />
                Notifiche chat
            </Label>
        </FormGroup>

        <!-- Browser notification permission status -->
        {#if local_settings.chat_notifications_enabled}
            <Alert
                color={notificationManager.permission === "granted"
                    ? "success"
                    : notificationManager.permission === "denied"
                      ? "danger"
                      : "warning"}
                class="mb-3">
                <div class="d-flex align-items-center gap-2">
                    <Icon
                        name={notificationManager.permission === "granted"
                            ? "check-circle-fill"
                            : notificationManager.permission === "denied"
                              ? "exclamation-circle-fill"
                              : "info-circle-fill"} />
                    <span>
                        {#if notificationManager.permission === "granted"}
                            <strong>Permessi concessi</strong>
                            - Le notifiche funzioneranno correttamente
                        {:else if notificationManager.permission === "denied"}
                            <strong>Permessi negati</strong>
                            - Le notifiche non funzioneranno finché non abiliti i permessi nelle impostazioni
                            del browser
                        {:else}
                            <strong>Permessi non richiesti</strong>
                            - Verranno richiesti al primo messaggio ricevuto
                        {/if}
                    </span>
                </div>
            </Alert>
        {/if}

        <!-- Messaging notifications switch -->
        <FormGroup>
            <Label for="messaging-notifications-switch" class="form-check-label">
                <Input
                    type="switch"
                    id="messaging-notifications-switch"
                    bind:checked={local_settings.messaging_notifications_enabled}
                    onchange={handleChange}
                    disabled={is_saving} />
                Notifiche messaggi
            </Label>
        </FormGroup>

        <!-- Board notifications switch -->
        <FormGroup>
            <Label for="board-notifications-switch" class="form-check-label">
                <Input
                    type="switch"
                    id="board-notifications-switch"
                    bind:checked={local_settings.board_notifications_enabled}
                    onchange={handleChange}
                    disabled={is_saving} />
                Notifiche bacheca
            </Label>
        </FormGroup>

        <hr class="my-4" />

        <!-- Appearance section -->
        <h5 class="mb-3">Aspetto</h5>

        <!-- Font size select -->
        <FormGroup>
            <Label for="font-size-select">Dimensione carattere</Label>
            <Input
                type="select"
                id="font-size-select"
                bind:value={local_settings.font_size}
                onchange={handleChange}
                disabled={is_saving}>
                <option value="small">Piccolo</option>
                <option value="medium">Medio</option>
                <option value="large">Grande</option>
            </Input>
        </FormGroup>

        <!-- Chat layout select -->
        <FormGroup>
            <Label for="chat-layout-select">Layout chat</Label>
            <Input
                type="select"
                id="chat-layout-select"
                bind:value={local_settings.chat_layout}
                onchange={handleChange}
                disabled={is_saving}>
                <option value="compact">Compatto</option>
                <option value="enlarged">Allargato</option>
                <!-- <option value="side-by-side-left">Affiancato (sinistra)</option>
                <option value="side-by-side-right">Affiancato (destra)</option> -->
            </Input>
        </FormGroup>

        <!-- Action buttons -->
        <div class="mt-4">
            <Button color="secondary" onclick={resetToDefaults} disabled={is_saving}>
                <Icon name="arrow-counterclockwise" />
                Ripristina predefiniti
            </Button>
        </div>
    </Form>
</div>

<!-- Success Toast -->
<Toast isOpen={show_success_toast} class="success-toast">
    <ToastBody>
        <Icon name="check-circle-fill" class="me-2 text-success" />
        Impostazioni salvate con successo
    </ToastBody>
</Toast>

<style>
    .settings-container {
        max-width: 600px;
    }

    :global(.success-toast) {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 1050;
        min-width: 400px;
        font-size: 1.1rem;
    }

    :global(.success-toast .toast-body) {
        padding: 1rem 1.25rem;
    }

    :global(.spin) {
        animation: spin 1s linear infinite;
    }

    @keyframes spin {
        from {
            transform: rotate(0deg);
        }
        to {
            transform: rotate(360deg);
        }
    }
</style>
