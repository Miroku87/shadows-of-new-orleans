import { auth } from "$lib/server/auth";
import type { Handle } from "@sveltejs/kit";
import { startBackgroundJobs } from '$lib/server/chat/background_jobs';
import { startLoginLockJob } from '$lib/server/system/login_lock_job';

// Start background jobs on server startup
let chat_job_interval: NodeJS.Timeout | null = null;
let login_lock_job_interval: NodeJS.Timeout | null = null;

if (!chat_job_interval) {
    chat_job_interval = startBackgroundJobs();
}
if (!login_lock_job_interval) {
    login_lock_job_interval = startLoginLockJob();
}

export const handle: Handle = async ({ event, resolve }) => {
    // Database connection is now handled in repositories

    const sessionId = event.cookies.get(auth.sessionCookieName);

    if (!sessionId) {
        event.locals.user = null;
        event.locals.session = null;
        return resolve(event);
    }

    try {
        const { session, user } = await auth.validateSession(sessionId);
        if (session && session.fresh) {
            const sessionCookie = auth.createSessionCookie(session.id);
            event.cookies.set(sessionCookie.name, sessionCookie.value, {
                path: "/",
                ...sessionCookie.attributes
            });
        }

        if (!session) {
            const sessionCookie = auth.createBlankSessionCookie();
            event.cookies.set(sessionCookie.name, sessionCookie.value, {
                path: "/",
                ...sessionCookie.attributes
            });
        }

        event.locals.user = user;
        event.locals.session = session;
    } catch (error) {
        console.error("Error validating session:", error);
    }

    return resolve(event);
};
