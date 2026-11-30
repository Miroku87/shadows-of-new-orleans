import { auth } from "$lib/server/auth";
import { json, error } from "@sveltejs/kit";
import { getCharacterPresenceRepository, getCharacterRepository } from "$lib/database/repository_factory";
import { presenceStore } from "$lib/server/chat/presence_store";
import { sseStore } from "$lib/server/chat/sse_store";
import { SSE_EVENT } from "$lib/types/sse";

export const POST = async ({ locals }) => {
    if (!locals.session) {
        locals.session = null;
        locals.user = null;
        return json({ success: true }, { status: 200 });
    }

    // Get character_id before invalidating session
    const character_id = locals.user?.id;

    // Clean up character presence if character exists
    if (!character_id) {
        error(400, 'No character associated with the current session.');
    }

    try {
        const presence_repository = getCharacterPresenceRepository();
        const presences = await presence_repository.findAllByCharacter(character_id);

        // Clean up each location
        for (const presence of presences) {
            presenceStore.remove(character_id, presence.location_id);
            sseStore.removeByCharacterAndLocation(character_id, presence.location_id);

            // Broadcast CHARACTER_LEFT to other clients
            await sseStore.broadcast(presence.location_id, SSE_EVENT.CHARACTER_LEFT, { character_id })
                .catch((err: unknown) => {
                    console.error(`Error broadcasting CHARACTER_LEFT during logout for location ${presence.location_id}:`, err);
                });
        }

        // Remove all presence records from database
        await presence_repository.removeAllByCharacter(character_id);
    } catch (err) {
        console.error('Error cleaning up character presence during logout:', err);
    }

    await auth.invalidateSession(locals.session.id);
    const sessionCookie = auth.createBlankSessionCookie();

    return json(
        { success: true },
        {
            headers: {
                'Set-Cookie': sessionCookie.serialize()
            }
        }
    );
};
