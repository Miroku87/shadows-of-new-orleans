import { json } from "@sveltejs/kit";
import type { VerifyEmailResponse } from "$lib/types/auth";
import { CharacterRepository } from "$lib/database/index";

/**
 * Handles email verification
 */
export const GET = async ({ url }) => {
    const token = url.searchParams.get('token');

    if (!token) {
        return json({
            success: false,
            message: "Token mancante"
        } satisfies VerifyEmailResponse, { status: 400 });
    }

    try {
        const character_repo = new CharacterRepository();
        const verification_successful = await character_repo.verifyEmail(token);

        if (verification_successful) {
            return json({
                success: true,
                message: "Email verificata con successo!"
            } satisfies VerifyEmailResponse, { status: 200 });
        } else {
            return json({
                success: false,
                message: "Token non valido o già utilizzato."
            } satisfies VerifyEmailResponse, { status: 400 });
        }
    } catch (error) {
        console.error('[VerifyEmail] Error verifying email:', error);
        return json({
            success: false,
            message: "Errore durante la verifica dell'email"
        } satisfies VerifyEmailResponse, { status: 500 });
    }
};
