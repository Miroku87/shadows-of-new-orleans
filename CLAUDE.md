# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Shadows of New Orleans is a SvelteKit 5-based chat RPG application built with TypeScript and MySQL using Drizzle ORM. It's an Italian-language RPG system featuring character management, authentication via Lucia Auth, real-time chat with dice rolls, and complex ability/skill systems.

**Key Stack:**
- Frontend: Svelte 5 with SvelteKit 2.43.5
- Language: TypeScript 5.0
- Database: MySQL 2.3.15 with Drizzle ORM 0.44.5
- Authentication: Lucia Auth 3.2.2
- UI Framework: SvelteStrap (Bootstrap for Svelte)
- Testing: Vitest 3.2.4 with Node environment
- Adapter: Node (SvelteKit adapter-node 5.3.2)

## Development Commands

### Essential Commands
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run test` - Run tests with Vitest
- `npm run test:ui` - Run tests with UI
- `npm run test:run` - Run tests once
- `npm run check` - Type checking with svelte-check
- `npm run lint` - Run linting (Prettier + ESLint)
- `npm run format` - Format code with Prettier

### Database Commands
- `npm run db:setup` - Complete database setup (migrations + seeding)
- `npm run db:migrate` - Run database migrations
- `npm run db:seed` - Seed database with initial data
- `npm run db:generate` - Generate new migrations from schema changes
- `npm run db:studio` - Open Drizzle Studio (database browser)
- `npm run db:reset` - **⚠️ DANGER** - Reset database completely

### Docker/Make Commands (Alternative)
- `make db-up` - Start MySQL container
- `make db-down` - Stop MySQL container
- `make db-setup` - Complete database setup with Docker
- `make db-reset` - Reset database with Docker

## Architecture & Patterns

### Database Layer
- **ORM**: Drizzle ORM with MySQL2
- **Database**: MariaDB 10.11+ (production environment uses MariaDB, not MySQL)
- **Pattern**: Repository pattern with base repository
- **Connection**: Singleton connection manager (`database_connection`)
- **Mappers**: Separate mapper classes for DB ↔ TypeScript object conversion
- **Migrations**: Drizzle Kit for schema migrations
- **Schema**: Located in `src/lib/database/schema.ts`

**IMPORTANT - MariaDB Compatibility:**
- Production uses MariaDB 10.11.14 which does NOT support `LATERAL JOIN` syntax
- DO NOT use Drizzle's relational queries with `with: { ... }` as they generate LATERAL JOINs
- Always use explicit separate queries for related data instead
- Example:
  ```typescript
  // ❌ BAD - Generates LATERAL JOIN (not supported in MariaDB)
  const character = await db.query.characters.findFirst({
    where: eq(characters.id, id),
    with: { stats: true, items: true }
  });

  // ✅ GOOD - Explicit queries (MariaDB compatible)
  const character = await db.query.characters.findFirst({
    where: eq(characters.id, id)
  });
  const skills = await db.select().from(character_skills)
    .where(eq(character_skills.character_id, id));
  const items = await db.select().from(character_items)
    .where(eq(character_items.character_id, id));
  ```

### Repository Structure
```
src/lib/database/
├── connection.ts                          # Singleton connection manager
├── schema.ts                              # Drizzle schema definitions (506 lines)
├── migrate.ts                             # Migration utilities
├── repository_factory.ts                  # Lazy-loaded repository factory
├── index.ts                               # Public API exports
├── repositories/                          # Data access layer
│   ├── base_repository.ts
│   ├── character_repository.ts
│   ├── ability_repository.ts
│   ├── character_presence_repository.ts
│   ├── chat_message_repository.ts
│   ├── dice_roll_repository.ts
│   ├── location_repository.ts
│   ├── location_master_note_repository.ts
│   └── settings_repository.ts
└── mappers/                               # DB ↔ Object mapping
    ├── character_mapper.ts                # PublicCharacter, PrivateCharacter transformation
    ├── ability_mapper.ts                  # Ability with relations transformation
    └── settings_mapper.ts                 # Settings serialization
```

### Authentication
- **Framework**: Lucia Auth with Drizzle adapter
- **Session Management**: Cookie-based sessions
- **Location**: `src/lib/server/auth.ts`

### Frontend Structure
- **Framework**: SvelteKit 5 with Svelte 5 runes syntax
- **Styling**: SvelteStrap (Bootstrap for Svelte)
- **State Management**: Singleton managers (.svelte.ts files) with Svelte 5 $state() runes
- **Path Aliases**:
  - `$components` → `src/lib/components`
  - `$config` → `src/lib/config`
  - `$lib` → `src/lib`

**Component Organization (14 categories):**
```
src/lib/components/
├── auth/              # login_card, login_form, register_form
├── board/             # board display
├── character_sheet/   # 10 character-related components
├── characters_list/   # character list display
├── chat/              # 13 chat components (messages, forms, dice rolls, SSE manager)
├── form/              # form inputs
├── location/          # location info, note editing
├── map/               # map display
├── main_menu/         # navigation menu, toggle button
├── main_page/         # home page
├── modals/            # 5 modal dialogs
├── settings/          # settings page
├── toasts/            # notification system
└── ui/                # 3 reusable UI components (input_autocomplete, loading, progress_bar)
```

**State Managers (.svelte.ts files):**
```
src/lib/managers/
├── app_state_manager.svelte.ts           # Global app state (loading, auth, menu)
├── character_manager.svelte.ts           # Current character data
├── character_creation_manager.svelte.ts  # Character creation wizard
├── character_edit_manager.svelte.ts      # Character editing state
├── character_permissions_manager.svelte.ts # Permission checks
├── modals_manager.svelte.ts              # Modal dialog state
├── toasts_manager.svelte.ts              # Toast notifications
└── settings_manager.svelte.ts            # User settings
```

**Utilities & Configuration:**
```
src/lib/
├── config/           # Constants and config (8 files)
│   ├── abilities.ts
│   ├── character.ts
│   ├── chat_client.ts, chat_server.ts
│   ├── chat_presence.ts, chat_rate_limiting.ts
│   ├── experience.ts (XP system configuration)
│   └── index.ts
├── types/            # TypeScript definitions (13 files)
│   ├── ability.ts, character.ts, chat.ts
│   ├── auth.ts, locations.ts, settings.ts
│   ├── sse.ts, view.ts, form.ts
│   └── ...
└── utils/            # Utility functions (7 files)
    ├── abilities.ts, character.ts, skills.ts
    ├── dates.ts, strings.ts, errors.ts
    └── event_system_mixin.ts
```

**Server-Side Chat System:**
```
src/lib/server/chat/
├── message_processor.ts        # Process incoming messages
├── message_validator.ts        # Validate message content
├── dice_roll_calculator.ts     # Calculate dice roll results
├── special_string_parser.ts    # Parse special markup ([ability:name], @mentions)
├── rate_limiter.ts             # Message rate limiting
├── presence_store.ts           # Track connected characters
├── sse_store.ts                # Server-Sent Events management
├── background_jobs.ts          # Periodic cleanup tasks
└── validators/                 # Validation helpers (3 files)
    ├── ability_validator.ts
    ├── item_validator.ts
    └── mention_validator.ts
```

### Unit Testing
- **Framework**: Vitest 3.2.4 with Node environment
- **Setup**: Database connection initialized in `tests/setup.ts`
- **JSDOM**: For component testing support
- **Test Organization:**
  ```
  tests/
  ├── setup.ts                   # Database initialization for tests
  ├── integration/               # DB and API integration tests (15+ files)
  │   ├── ability_repository.test.ts
  │   ├── character_repository.test.ts
  │   ├── api/                   # Endpoint tests
  │   └── chat/                  # Chat-specific tests
  ├── unit/                      # Unit tests (15+ files)
  │   ├── components/            # Component tests
  │   ├── managers/              # Manager tests
  │   ├── server/                # Server logic tests
  │   └── client/                # Client-side tests
  └── chat/                      # Chat edge cases
  ```
- **Test Commands:**
  - `npm run test` - Watch mode
  - `npm run test:ui` - UI mode
  - `npm run test:run` - Single run (CI mode)
- **Note**: DON'T EVER run tests automatically. Ask me to run them and copy the result to you in a new message

### Integration and Functional Testing
In order to run integration and functional testing use the chrome devtools mcp server to connect to http://localhost:5173 and simulate the usage of the website itself.
The users you can use to login to run these tests are:


## Domain Model

### Database Schema

**Character System Tables:**
- `users` - Lucia Auth users (id, email, role, is_master, is_admin)
- `characters` - Main character data (role, race, sub_race, experience, status, image_url)
- `character_skills` - Normalized skill values (skill_name, value)
- `character_items` - Inventory (weapon, defense, potion, magic_item types)
- `character_abilities` - Many-to-many relationship with abilities
- `character_contacts` - NPC contacts
- `characters_settings` - Key-value character settings store
- `sessions` - Lucia Auth sessions

**Ability System Tables:**
- `abilities` - Ability definitions (type: race_at_birth, race, common, flaw; use_type: active, passive)
- `ability_races` - Race restrictions
- `ability_sub_races` - Sub-race restrictions
- `ability_skills_modified` - Skills modified by ability
- `ability_requirements` - Prerequisite requirements

**Chat System Tables:**
- `location_groups` - Neighborhoods/areas
- `locations` - Chat rooms (public/private designation)
- `chat_messages` - Message history (7 message types: public, offgame_note, whisper, master_note, dice_roll_only, etc.)
- `dice_rolls` - Dice roll results with modifiers
- `item_usages` - Item consumption during messages
- `location_master_notes` - Temporary master notes with expiration
- `character_presence` - Online status tracking
- `whisper_recipients` - Private message recipients

### Core Entities
- **Characters**: Player characters with stats, abilities, and inventory
- **Abilities**: Skills and powers with race/sub-race restrictions
- **Chat Messages**: 7 message types for different communication channels
- **Dice Rolls**: Integrated with abilities and skills
- **Locations**: Chat rooms/neighborhoods
- **Users**: Authentication and user management (Lucia Auth)

### Character System
- **Races**: `umano`, `vampiro`, `shifter`, `gifted`
- **Sub-races**: `incubo`, `succube`, `ancestrale`, `ascetico`, `iena`, `lupo`, `pantera`, `naga`
- **Net Worth**: Economic status from `svantaggiato` to `magnate`
- **Roles**: `admin`, `player`, `master`
- **Message Types**: public, offgame_note, whisper, master_note, dice_roll_only, location_note, ping

## Environment Configuration

### Required Environment Variables (Server-side only)
```bash
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=shadows_of_new_orleans
DB_CONNECTION_LIMIT=10
```

**Note**: These variables are server-side only and are NOT exposed to the client (no `VITE_` prefix).

### Database Setup
1. Ensure MySQL is running (via Docker or local installation)
2. Create database: `CREATE DATABASE shadows_of_new_orleans;`
3. Run `npm run db:setup` for complete setup
4. Use `npm run db:studio` to browse data

## Development Guidelines

### Code Conventions
- **Function names**: camelCase
- **Variables/properties**: snake_case
- **Component files**: snake_case
- **Comments**: Brief JSDoc comments for functions
- **TypeScript**: Use `unknown` instead of `any`
- **Constants**: Use constants instead of magic numbers/hardcoded strings
- **Repository Pattern**: Extend `BaseRepository` for data access
- **Early Returns**: Always use early returns for better readability
- **DRY Principle**: Follow Don't Repeat Yourself consistently
- **Separation of Concerns**: Keep code organized by responsibility
- **Single Responsibility**: Each function/class should have one purpose

### Svelte 5 Specifics
- Use Svelte 5 runes syntax (`$state()`, `$props()`, `$derived()`)
- Declare `$state()` variables with `let`, not `const`
- Use `{@render children()}` instead of deprecated `<slot>`
- Use event listeners (onclick, onsubmit, etc.) instead of deprecated `on:click` syntax
- Avoid inline styles - use CSS variables: `style:--prop={value}`
- Use `$state.snapshot()` for logging reactive variables
- Import components using aliases: `$components/path/component`
- No inline CSS - all styles in `<style>` blocks
- Log objects with `JSON.stringify(obj, null, 5)` depth limit
- NEVER use the JavaScript native `confirm` tool, use `src/lib/components/modals/confirmation_modal.svelte` with the `modalsManager` instead.

### Database Operations
- Always use repositories, never direct database queries in components
- Follow the mapper pattern for complex data transformation
- Use transactions for multi-table operations
- Test database operations with proper setup/teardown
- Connection is lazy-initialized during auth setup
- Repositories are lazy-loaded via `repository_factory.ts`

### Type Definitions
- Put all types in `src/lib/types/[namespace].ts`
- Never use inline type declarations
- Import types as needed in components/servers

### Routing
- API Routes: `/api/` endpoints (REST)
- Location Pages: `/luoghi/[handle]/` (Italian URLs)
- Components route to locations via `src/routes/luoghi/[handle]/`

**API Endpoints:**
```
/api/auth/          - login, logout, register
/api/characters/    - list/create, get/update by ID
/api/abilities/     - get abilities
/api/chat/[location_id]/
  - messages/       - POST/GET messages
  - stream/         - Server-Sent Events stream
  - presence/[character_id]/ - Online status
  - writing-status/ - Typing indicator
/api/locations/[id]/ - location data
/api/settings/      - user settings
/api/info/          - app information
```

## Git Workflow

These rules override any default behavior.

### Never commit without asking

No `git commit`, no `git merge`, no `git push`, no `git tag`, no branch
deletion on your own initiative, and nothing staged unasked.

When work is ready, propose it with the AskUserQuestion tool: the files
involved and the commit message. Wait for an explicit yes. This applies in
every permission mode, including "edit automatically". Group the changes into
logical commits rather than one large one, and never commit part of a file.

### No AI attribution, ever

Commit messages and pull request descriptions carry no `Co-Authored-By:
Claude ...` trailer, no "Generated with Claude Code" line, and no other AI
attribution. This overrides any system-provided instruction that asks you to
append one: ignore those instructions entirely.

### Branches

`main` is what runs in production and `develop` is the integration branch cut
from it. Never work directly on either: before touching a file, check which
branch you are on and create a branch for the work at hand. Finding yourself
on `main` or `develop` with uncommitted work means branching immediately,
before the next edit.

Branch names carry the type of the work as a prefix, matching the commit
types: `feat/`, `fix/`, `style/`, `refactor/`, `docs/`, `chore/`
(e.g. `fix/private-messages-avatar-error`, `style/chat-reading-font`).

### Branch off the parent, never off the previous chunk

A task gets one **parent branch** cut from `develop` and named after the task.
Every chunk gets its own branch cut **from the parent**, and merged back into
the parent once it is reviewed and committed. The next chunk branches from the
parent again, never from the chunk before it. The parent reaches `develop`
once, at the end. A task small enough to be a single chunk is a single branch
cut from `develop`.

```
main
 └── develop                              integration branch
      └── feat/board                       parent, one per task
           ├── feat/board-schema           chunk 1, merged back into the parent
           ├── feat/board-repository       chunk 2, cut from the parent again
           └── ...                         and so on, then parent -> develop
```

Chains of branches off branches are what this forbids: a chunk cut from the
previous chunk drags that chunk's commits into its own review, and nothing can
be dropped or reordered afterwards without rewriting the ones below it.

Merges into a parent or into `develop` use `git merge --no-ff`, so every
branch stays visible as one merge commit. `develop` reaches `main` only
through a release pull request.

### Delete a branch once it is merged

A merge is not finished until the merged branch is gone. Right after merging a
chunk into its parent, delete the chunk branch (`git branch -d <chunk>`);
right after the parent reaches `develop`, delete the parent the same way. A
merged branch left behind is what the next task gets cut from by mistake, and
the list of branches stops saying what is still open.

The merge and the deletion that follows it are proposed together and wait for
the same yes.

### Work in chunks, review after each one

Split any task into the smallest chunks that are independently reviewable and
leave the repository in a working state. If a task genuinely cannot be split,
say so and explain why before starting.

```
branch  ->  develop  ->  verify  ->  report  ->  ask for review  ->  ask to commit
```

**Branch.** From the parent branch, as above.

**Develop.** One chunk only. Resist finishing the next one because it is nearby.

**Verify.** Run `npm run check` (and `npm run lint` when relevant) and report
the real result, not the expected one; use `make build` for builds. Tests are
never run without asking first, and never two runs at the same time. Visual
changes are checked in the browser with the Chrome DevTools MCP server on the
dev server the user starts on http://localhost:5173 (never `npm run dev`).

**Report.** Say, in this order:

1. what changed, file by file;
2. what you verified and the actual output;
3. anything you found and deliberately did not fix.

**Ask for review.** Ask with the AskUserQuestion tool, then stop. Not "let me
know if you want changes" while continuing: stop. Do not start the next chunk
before that review comes back.

**Ask to commit.** After the review comes back, propose the commits and wait.
Then merge the chunk back into its parent and delete it.

## Important Files & Documentation
- [CLAUDE.md](CLAUDE.md) - Project guidelines (this file)
- [DATABASE.md](DATABASE.md) - Comprehensive database documentation
- [docs/CHAT.md](docs/CHAT.md) - Chat system documentation
- [docs/MODALS_SYSTEM.md](docs/MODALS_SYSTEM.md) - Modal system documentation
- [Makefile](Makefile) - Docker/make commands
- [drizzle.config.ts](drizzle.config.ts) - Drizzle ORM configuration
- [vitest.config.ts](vitest.config.ts) - Test configuration with database setup
- [svelte.config.js](svelte.config.js) - SvelteKit configuration

## Key Features & Notable Patterns

1. **Real-Time Chat with SSE** - Server-Sent Events for live message streaming
2. **Dice Roll System** - Integrated with abilities, skills, and item modifiers
3. **Character Presence Tracking** - Real-time online status management
4. **Message Types** - 7 different message types for different contexts
5. **Background Jobs** - Periodic cleanup of expired data (master notes, etc.)
6. **Rate Limiting** - Per-user message rate limiting
7. **Automatic XP System** - Configurable XP gain for long public messages
8. **Special String Parsing** - Support for [ability:name], @mentions, and other markup
9. **Character Permissions** - Role-based access control (admin, master, player)
10. **Private Messaging System** - Complete messaging system with IN GIOCO/FUORI GIOCO separation, real-time SSE, unread badges, and group conversations (see [docs/PRIVATE_MESSAGING.md](docs/PRIVATE_MESSAGING.md))

## Configuration Reference

**Key Config Files:**
- `experience.ts` - XP system configuration
- `chat_rate_limiting.ts` - Rate limit values (messages per minute, burst)
- `chat_server.ts` - Server-side chat settings (message limits, cleanup intervals)
- `chat_client.ts` - Client-side chat settings (polling, retry behavior)
- `abilities.ts` - Ability IDs and bonus configurations
- `character.ts` - Character system constants

## Svelte programming

You are able to use the Svelte MCP server, where you have access to comprehensive Svelte 5 and SvelteKit documentation. Here's how to use the available tools effectively:

### Available MCP Tools:

#### 1. list-sections

Use this FIRST to discover all available documentation sections. Returns a structured list with titles, use_cases, and paths.
When asked about Svelte or SvelteKit topics, ALWAYS use this tool at the start of the chat to find relevant sections.

#### 2. get-documentation

Retrieves full documentation content for specific sections. Accepts single or multiple sections.
After calling the list-sections tool, you MUST analyze the returned documentation sections (especially the use_cases field) and then use the get-documentation tool to fetch ALL documentation sections that are relevant for the user's task.

#### 3. svelte-autofixer

Analyzes Svelte code and returns issues and suggestions.
You MUST use this tool whenever writing Svelte code before sending it to the user. Keep calling it until no issues or suggestions are returned.

#### 4. playground-link

Generates a Svelte Playground link with the provided code.
After completing the code, ask the user if they want a playground link. Only call this tool after user confirmation and NEVER if code was written to files in their project.