import { json } from "@sveltejs/kit";
import type { ResendVerificationRequest, ResendVerificationResponse } from "$lib/types/auth";
import { CharacterRepository } from "$lib/database/index";
import { email_sender } from "$lib/server/email/email_sender";
import { VERIFICATION_EMAIL_MAX_REQUESTS, VERIFICATION_EMAIL_WINDOW_HOURS } from "$lib/config/email_verification";

/**
 * Handles resending verification email
 */
export const POST = async ({ request, getClientAddress }) => {
    const data: ResendVerificationRequest = await request.json();
    const { email } = data;

    // Validate email format
    const email_regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !email_regex.test(email)) {
        return json({
            success: false,
            message: "Formato email non valido"
        } satisfies ResendVerificationResponse, { status: 400 });
    }

    const normalized_email = email.toLowerCase().trim();
    const ip_address = getClientAddress();

    try {
        const character_repo = new CharacterRepository();

        // Check rate limiting
        const rate_limit_exceeded = await character_repo.checkVerificationRateLimit(
            normalized_email,
            VERIFICATION_EMAIL_MAX_REQUESTS,
            VERIFICATION_EMAIL_WINDOW_HOURS
        );

        if (rate_limit_exceeded) {
            return json({
                success: false,
                message: "Troppi tentativi. Riprova più tardi."
            } satisfies ResendVerificationResponse, { status: 429 });
        }

        // Log the request for rate limiting
        await character_repo.logVerificationRequest(normalized_email, ip_address);

        // Get character by email
        const character_id = await character_repo.getCharacterIdByEmail(normalized_email);

        // Always return generic success message (don't reveal if email exists)
        if (!character_id) {
            return json({
                success: true,
                message: "Se l'email è registrata, riceverai un link di verifica."
            } satisfies ResendVerificationResponse, { status: 200 });
        }

        // Check if already verified
        const is_verified = await character_repo.isEmailVerified(character_id);
        if (is_verified) {
            return json({
                success: true,
                message: "L'email è già stata verificata. Puoi effettuare il login."
            } satisfies ResendVerificationResponse, { status: 200 });
        }

        // Get character name for email
        const character = await character_repo.getPublicCharacterById(character_id);
        if (!character) {
            return json({
                success: true,
                message: "Se l'email è registrata, riceverai un link di verifica."
            } satisfies ResendVerificationResponse, { status: 200 });
        }

        // Generate new token and send email
        try {
            // Initialize email sender
            email_sender.initialize();

            if (email_sender.isInitialized()) {
                const token = await character_repo.createVerificationToken(character_id);
                const email_sent = await email_sender.sendVerificationEmail(
                    normalized_email,
                    character.name,
                    token
                );

                if (!email_sent) {
                    console.error('[ResendVerification] Failed to send verification email');
                }
            } else {
                console.error('[ResendVerification] Email sender not initialized. Skipping verification email.');
            }
        } catch (email_error) {
            console.error('[ResendVerification] Error sending verification email:', email_error);
            // Don't fail the request if email sending fails
        }

        return json({
            success: true,
            message: "Se l'email è registrata, riceverai un link di verifica."
        } satisfies ResendVerificationResponse, { status: 200 });

    } catch (error) {
        console.error('[ResendVerification] Error:', error);
        return json({
            success: false,
            message: "Errore durante l'invio dell'email"
        } satisfies ResendVerificationResponse, { status: 500 });
    }
};
