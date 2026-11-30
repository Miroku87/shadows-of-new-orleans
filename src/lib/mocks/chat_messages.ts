// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-02-20
//

import type { ChatMessage } from '$lib/types/chat';

export const mockChatMessage: ChatMessage = {
	id: 1,
	location_id: 1,
	character_id: 1,
	message_type: 'public',
	message: 'Hello, world!',
	character_tag: null,
	message_tag: null,
	status: 'active',
	created_at: new Date('2025-02-20T12:00:00Z'),
	character: {
		id: 1,
		name: 'Miroku',
		profile_thumbnail: null
	},
	dice_rolls: [],
	item_usages: [],
	whisper_recipients: []
};
