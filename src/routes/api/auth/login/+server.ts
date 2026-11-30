import { CharacterRepository } from "$lib/database";
import { auth } from "$lib/server/auth";
import { json, error } from "@sveltejs/kit";
import bcrypt from "bcrypt";
import { ENABLE_EMAIL_VERIFICATION } from "$env/static/private";
import { getLoginLockRepository } from "$lib/database/repository_factory";
import { STATUS_DELETED } from "$lib/types/character";

export const POST = async ({ request }) => {
    const { email, password } = await request.json();

    try {
        const character_repo = new CharacterRepository();
        const user = await character_repo.getCharacterForAuth(email);

        if (!user || !await bcrypt.compare(password, user.password))
            return error(401, "Invalid password");

        // Block login for deleted characters
        if (user.status === STATUS_DELETED) {
            return error(401, "Invalid password");
        }

        // Check if email verification is enabled and if user's email is verified
        const verification_enabled = ENABLE_EMAIL_VERIFICATION !== 'false';
        if (verification_enabled) {
            const is_verified = await character_repo.isEmailVerified(user.id);
            if (!is_verified) {
                return json(
                    {
                        success: false,
                        message: "Email non verificata. Controlla la tua casella di posta (anche spam) per il link di verifica."
                    },
                    { status: 403 }
                );
            }
        }

        // Check login lock
        const lock_repo = getLoginLockRepository();
        const lock_check = await lock_repo.isLoginAllowed(user.id, user.role);

        if (!lock_check.allowed) {
            return json(
                {
                    success: false,
                    locked: true,
                    reopen_at: lock_check.lock?.reopen_at?.toISOString() ?? null
                },
                { status: 423 }
            );
        }

        const session = await auth.createSession(user.id, {});
        const sessionCookie = auth.createSessionCookie(session.id);
        character_repo.updateLastLogin(user.id, new Date());

        // Include scheduled lock info if there's a future lock
        const response_body: Record<string, unknown> = { success: true };
        if (lock_check.lock && lock_check.lock.start_at > new Date()) {
            response_body.scheduled_lock = {
                start_at: lock_check.lock.start_at.toISOString(),
                reopen_at: lock_check.lock.reopen_at?.toISOString() ?? null
            };
        }

        return json(
            response_body,
            {
                headers: {
                    'Set-Cookie': sessionCookie.serialize()
                }
            }
        );
    } catch (err) {
        console.error("Login error:", err);
        return json({ success: false }, { status: 500 });
    }
};
