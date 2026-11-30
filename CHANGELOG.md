# Shadows of New Orleans

This project uses [Semantic Versioning](https://semver.org/): MAJOR.MINOR.PATCH.

---
## [1.12.1] - 2026-10-13
- Design: system sans-serif font in text areas for master notes and backgrounds
- Deploy: set the swap time per staged build with SWAP_AT (05:30 by default)
- Deploy: swap cron runs every few minutes; swap-status shows each build's time

## [1.12.0] - 2026-10-05
- Design: new Art Nouveau dark theme on the teal blackboard texture with gilt and brass ornaments
- Design: new fonts, Troemys Deco for display, Kurale for titles and UI, Cormorant Upright for text
- Design: restyle buttons as scooped plaques, small buttons as ribbons, icon buttons as medallions
- Design: modals with scooped corners and a gilt inner line; small modals widened to 420px
- Design: restyle forms, cards, tabs, badges, toasts, tables, accordions and progress bars
- Login: show the ivory logo inside the gilt frame on the login and email verification pages
- Menu: show the ivory logo at the top of the sidebar
- Chat: give each message channel its own look, with out-of-game notes distinct from actions
- Chat: system sans-serif font for chat, board and private messages; free tags in lilac
- Chat: click an ability in a message to open the manual on its paragraph
- Chat: click a tagged character in a message to open their character sheet
- Manual: the sidebar follows the scroll and expands down to the current section
- Weather: fix moon phase icons showing the opposite phase
- Messaging: gold for IN GIOCO and mist blue for FUORI GIOCO; softer conversation layout
- Messaging: fix error modal on IN GIOCO/FUORI GIOCO tab switch
- Messaging: show the initial when an avatar image fails to load
- Characters List: compact table; sub-race and location columns hidden below large screens
- Character Sheet: shorten the pending status label to "Da approvare"
- Settings: font size options are now 16, 18 and 20px
- Deploy: deferred production deploy, a cron job swaps the staged build live (05:30 by default)

## [1.11.0] - 2026-07-27
- Chat: keep active participation across reconnections instead of a disconnect grace period
- Chat: clear participation only on logout, location switch or the 12h inactivity cleanup

## [1.10.0] - 2026-07-10
- Chat: add admin-only "Carica tutta la storia" button to load every message in a location
- Chat: support ?all=true on the GET messages endpoint to bypass pagination for admins
- Chat: fix infinite scroll with a reactive IntersectionObserver and min-height trigger

## [1.9.4] - 2026-05-27
- Messaging: add rich-text Quill editor with server-side HTML sanitization in conversations
- Messaging: strip markup to plain text in previews, notifications and conversation list
- Messaging: use /api/characters/minimal when adding participants so they are selectable
- Chat: keep presence during a disconnect grace period and cancel removal on reconnect
- Chat: show only characters with a live SSE connection on initial load
- Chat: preserve selected message type when switching away from master note
- Chat: read paginated response wrapper on reload, fixing reload button and infinite scroll
- Chat: render newest messages on reload by syncing message state via derived value
- Chat: preserve line breaks and consecutive spaces in messages with pre-wrap
- Dice Rolls: apply spark bonus to race_at_birth abilities, not only race and common
- Mobile: force 16px form fields on touch devices to prevent iOS input auto-zoom
- Board: fix thread edit form duplicating fields by populating values only once
- Board: resolve allowed character names after the character list finishes loading
- Board: load editor character list from lightweight /api/characters/minimal endpoint
- Board: respect thread/board visibility in SSE notifications and unread badge counts
- Chat: hide whispers not addressed to the current character on initial page load

## [1.9.3] - 2026-04-11
- Fix: sveltestrap modals invisible with prefers-reduced-motion: reduce
- Debug: add /debug page accessible without login for troubleshooting

## [1.9.2] - 2026-04-07
- Weather: handle Open-Meteo API failures gracefully instead of crashing
- Weather: show "Meteo non disponibile" fallback when data is unavailable

## [1.9.1] - 2026-03-19
- Character Sheet: switched private notes and private background places

## [1.9.0] - 2026-03-18
- Character Sheet: add admin-only soft delete button with confirmation modal
- Character Sheet: fix master edit blocked by unchanged race/sub_race in payload
- Character Sheet: fix skill names shown in English in ability details
- Chat: award XP for master_note messages with 500+ characters
- Chat: add admin-only date range picker in export modal
- Chat: relocated used characters count
- Messaging: allow deleting 1:1 conversations with rejoin on re-contact
- Messaging: block in-game messages for non-approved characters (UI + API)
- Messaging: default to off-game when opening from character list
- Messaging: fix empty avatar in conversation list for missing cache entries
- Messaging: show all participants in list even if they left the conversation
- Messaging: use confirmation modal instead of native browser confirm
- Login: add game manual link to login card
- Fix: NaN roll_number validation in wild magic API and tests
- Fix: html sanitizer test expecting target attribute to be stripped
- Fix: wild magic repository test assuming empty table on first run
- Chore: increase game manual cache TTL to 24 hours
- Chore: update favicon
- Refactor: consolidate date utility functions

## [1.8.0] - 2026-03-17
- Map: add neighborhood highlight overlay on label hover with opacity transition
- Chat: add export modal with session detection, dark theme and permission filter
- Chat: add download button in sidebar
- Chat: removed chat page title
- Chat: removed newline from chat messages
- Location: improved location info modal on mobile
- Game Manual: add modal for fetching and displaying rules

## [1.7.0] - 2026-03-16
- Wild Magic: add effects database layer (schema, repository, mapper)
- Wild Magic: add admin API endpoints for effects CRUD
- Wild Magic: add admin UI for managing effects
- Wild Magic: integrate d100 roll in chat system
- Chat: preserve tab form state on tab switch, reset dice form after submit
- Chat: fix players allowed to send whispered dice rolls
- Chat: block wild magic whispers
- Auth: add post-login redirect to character sheet modal
- Admin: add Telegram notification for character approval requests

## [1.6.0] - 2026-03-11
- Character Sheet: simplify approve/disapprove buttons, remove duplicated block
- Character Sheet: replace magic status strings with constants
- Character Sheet: removed useless "Add to Contacts" button

## [1.5.1] - 2026-03-07
- Private Messages: fix "new message" button crash caused by `/api/characters` response not being accessed correctly (paginated object instead of array)
- Private Messages: defer 1:1 conversation creation to first message sent
- Private Messages: hide empty conversations from conversation list
- Private Messages: fix conversation preview showing "Nessun messaggio" after sending

## [1.5.0] - 2026-03-05
- Added custom Tooltip manager to fix error while deleting board threads messages

## [1.4.1] - 2026-03-04
- Chat Location: hiding "Edit" button to non-master and non-admin characters

## [1.4.0] - 2026-03-02

- Board: open links in new tab (`target="_blank"`, `rel="noopener noreferrer"`) in message and quoted message content
- Board: fix ordered/unordered list behavior in editor — Enter inside a list item no longer inserts a `<br>`
- Board: add paragraph heading picker (H1, H2, H3) to the editor toolbar
- Board: allow `h1`/`h2`/`h3` tags and `target`/`rel` attributes through the server-side HTML sanitizer

---

## [1.3.1] - 2026-03-02

- Makefile: auto-calculate semver components in the `bumpver` command
- Heartbeat: fix online/idle detection broken by Node.js/MariaDB timezone mismatch (use SQL `NOW()` for all timestamp writes and comparisons)

---

## [1.3.0] - 2026-03-02

- Heartbeat: add 3-state presence system (online, idle, offline) with client manager
- Heartbeat: add backend repository methods, API endpoints and schema columns
- Heartbeat: add `OFFLINE_MINUTES` environment config
- Heartbeat: add integration and unit tests
- Board: add bulk mark read/unread for all messages in a section
- Board: add toggle state to mark-unread button in thread view
- Board: replace text buttons with icon components
- Deploy: add SSH-based deployment script with atomic swap

---

## [1.2.0] - 2026-03-01

- Admin: convert admin tools modal into a hub with dedicated sub-modals

---

## [1.1.0] - 2026-03-01

- Admin: add admin tools modal with login lock UI and lock warnings
- Admin: add force-logout and login-lock API with background enforcement
- Admin: add dedicated System SSE channel for system-wide events
- Admin: add `login_lock` schema, types, and repository
- Editor: add reusable Quill WYSIWYG editor component
- Editor: add image URL insertion, resize via modal, and base64 blocking
- Board: move message editing to a modal with the Quill editor
- Sanitizer: add HTML sanitization and rendering for master notes
- Version: serve `APP_VERSION` from server instead of exposing it to the client
- Fix: correct skill purchase check logic

---

## [1.0.1] - 2026-03-01

- Fix: improve error message when changing password

---

## [1.0.0] - 2026-03-01

- Abilities: add full CRUD backend and frontend UI for ability management
- Abilities: include `is_active` flag in mappings; filter inactive abilities in queries
- Abilities: fix `COMMON_ABILITY_LEVEL_BONUS` values and inactive row opacity
- Private messaging: rework conversation avatar collage with clip-path layout
- Private messaging: optimize character cache with lightweight `CachedCharacter` type
- Private messaging: fix group conversation rename functionality
- Private messaging: fix `last_message_sender` always showing unknown
- Private messaging: prevent self-conversation creation from character list
- Modals: add rules modal and integrate with registration form
- Weather: add weather widget in main menu with tooltip and moon phase label
- Weather: add weather override modal and API endpoint for master/admin
- Weather: add caching system with DB storage and server-side fetching
- Weather: auto-refresh widget on hour change; use Italian timezone
- Map: add interactive SVG map with zoom, pan, and animated label system
- Map: add map coordinate schema, types, API and state manager
- Chat: implement mobile drawer component for message form
- Chat: enhance mobile responsiveness and UI
- Chat: enhance tab content styling with dynamic classes
- Characters: add online status indicator with session-based detection
- Characters: add filtering, sorting and pagination to characters list
- Characters: add location column with sorting support
- Characters: add editable skill bonuses system
- Characters: add Italian language search for role and status fields
- Dice: migrate base rolls from d20 to d10; add spark for race abilities
- Board: add board frontend components and real-time SSE stream
- Board: add section, thread, reply API endpoints and repositories
- Board: add permissions, HTML sanitizer and validators with tests
- Auth: add forgot password UI and backend logic
- Auth: implement email verification infrastructure and UI
- Auth: implement password change functionality with validation
- Notifications: add browser notification manager and permission request UI
- Spectator: add spectator mode for multi-tab chat presence
- XP: implement automatic XP gain system for long public messages
- SSE: add SSE manager with event system mixin for real-time updates
- Chat: add perception dice roll and characteristic roll types
- Chat: implement whisper reply functionality with inline icon
- Chat: implement individual dice roll visibility with auto-override
- Chat: add whisper to master group functionality
- Locations: use handle-based URLs instead of numeric IDs
- Locations: add location name to spectator overlay and confirmation modal
- Locations: add location info edit mode with master notes management
- Environment: switch to per-environment `.env` files
- Environment: add `VITE_MAP_CACHE_ENABLED` toggle

---

## [0.1.0] - 2026-02-20

- Authentication: registration, login, logout, session management
- Character creation: multi-step wizard with skills, abilities, appearance
- Character sheet: full view/edit with cooldown management and approval flow
- Abilities: purchase/return system with XP validation and tier support
- Settings: auto-save settings with font size and notification preferences
- Chat: full chat room system with 7 message types and rate limiting
- Chat: SSE real-time updates for messages, presence, and events
- Chat: dice roll system integrated with abilities, skills, and item modifiers
- Chat: special string parsing for `[ability:name]` and `@mentions`
- Private messaging: WhatsApp-style conversations with SSE and unread badges
- Private messaging: group conversations with rename and leave support
- Private messaging: add participants and system message support
- Admin: character approval/disapproval workflow
- Master: master notes with expiration on locations
- Database: full schema with Drizzle ORM and MariaDB-compatible queries
- Deploy: multi-environment deployment configuration
