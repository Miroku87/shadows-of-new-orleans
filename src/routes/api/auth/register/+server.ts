import { json, error } from "@sveltejs/kit";
import type { RegistrationRequest } from "$lib/types/auth";
import { CharacterRepository } from "$lib/database/index";
import { ENABLE_EMAIL_VERIFICATION } from "$env/static/private";
import { email_sender } from "$lib/server/email/email_sender";

/**
 * Handles user registration
 */
export const POST = async ({ request }) => {
    const data: RegistrationRequest = await request.json();
    const { email, password, character_name, rules_accepted, age_accepted } = data;

    // Server-side validation
    if (!email || !password || !character_name) {
        return error(400, "Tutti i campi sono obbligatori");
    }

    // Validate acceptance of rules and age declaration
    if (rules_accepted !== true) {
        return error(400, "Devi accettare il regolamento");
    }

    if (age_accepted !== true) {
        return error(400, "Devi confermare di avere più di 18 anni");
    }

    // Validate email format
    const email_regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email_regex.test(email)) {
        return error(400, "Formato email non valido");
    }

    // Validate password strength
    if (password.length < 8) {
        return error(400, "La password deve essere di almeno 8 caratteri");
    }

    // Validate character name (alphanumeric + spaces, 3-20 chars)
    if (character_name.length < 3 || character_name.length > 20) {
        return error(400, "Il nome del personaggio deve essere tra 3 e 20 caratteri");
    }

    try {
        const character_repo = new CharacterRepository();

        // Check if email verification is enabled
        const verification_enabled = ENABLE_EMAIL_VERIFICATION !== 'false';

        const character_id = await character_repo.createCharacter({
            email: email.toLowerCase().trim(),
            password,
            name: character_name.trim(),
            email_verified: verification_enabled ? 0 : 1
        });

        // If verification is enabled, send verification email
        if (verification_enabled) {
            try {
                // Initialize email sender
                email_sender.initialize();

                if (email_sender.isInitialized()) {
                    const token = await character_repo.createVerificationToken(character_id);
                    const email_sent = await email_sender.sendVerificationEmail(
                        email.toLowerCase().trim(),
                        character_name.trim(),
                        token
                    );

                    if (!email_sent) {
                        console.error('[Registration] Failed to send verification email, but registration completed');
                    }
                } else {
                    console.error('[Registration] Email sender not initialized. Skipping verification email.');
                }
            } catch (email_error) {
                console.error('[Registration] Error sending verification email:', email_error);
                // Don't fail the registration if email sending fails
            }

            return json({
                success: true,
                message: "Registrazione completata! Controlla la tua email (anche spam) per il link di verifica.",
                character_id,
                requires_verification: true
            }, { status: 201 });
        }

        return json({
            success: true,
            message: "Registrazione completata con successo",
            character_id,
            requires_verification: false
        }, { status: 201 });

    } catch (repo_error) {
        const error_message = repo_error instanceof Error ? repo_error.message : "Errore sconosciuto";

        if (error_message.includes("Email already exists")) {
            return error(409, "Email già registrata");
        }

        if (error_message.includes("Character name already exists")) {
            return error(409, "Nome personaggio già in uso");
        }

        console.error("Database error during registration:", repo_error);
        return error(500, "Errore interno del server");
    }
};
