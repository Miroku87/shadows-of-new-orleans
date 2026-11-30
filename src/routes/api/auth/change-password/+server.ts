import { json, error, isHttpError } from "@sveltejs/kit";
import type { ChangePasswordRequest } from "$lib/types/auth";
import { CharacterRepository } from "$lib/database";

const MIN_PASSWORD_LENGTH = 8;

/**
 * Handles password change for authenticated users
 */
export const POST = async ({ request, locals }) => {
	if (!locals.session || !locals.user) {
		return error(401, "Devi essere autenticato per cambiare la password");
	}

	const character_id = locals.user.id;
	const session_id = locals.session.id;

	const data: ChangePasswordRequest = await request.json();
	const { current_password, new_password, confirm_password } = data;

	if (!current_password || !new_password || !confirm_password) {
		return error(400, "Tutti i campi sono obbligatori");
	}

	if (new_password.length < MIN_PASSWORD_LENGTH) {
		return error(400, `La nuova password deve essere di almeno ${MIN_PASSWORD_LENGTH} caratteri`);
	}

	if (new_password !== confirm_password) {
		return error(400, "Le password non corrispondono");
	}

	if (current_password === new_password) {
		return error(400, "La nuova password deve essere diversa dalla password attuale");
	}

	try {
		const character_repo = new CharacterRepository();

		const is_valid = await character_repo.verifyPassword(character_id, current_password);
		if (!is_valid) {
			return error(401, "Password attuale non corretta");
		}

		await character_repo.updatePassword(character_id, new_password);

		const sessions_invalidated = await character_repo.invalidateOtherSessions(character_id, session_id);

		return json({
			success: true,
			message: "Password cambiata con successo",
			sessions_invalidated
		}, { status: 200 });

	} catch (repo_error) {
		if (isHttpError(repo_error)) {
			throw repo_error;
		}

		const error_message = repo_error instanceof Error ? repo_error.message : "Errore sconosciuto";
		console.error("Error changing password:", repo_error);

		if (error_message.includes("Character not found")) {
			return error(404, "Personaggio non trovato");
		}

		return error(500, "Errore interno del server durante il cambio password");
	}
};
