# Piano di Sviluppo: Sistema Chat Rooms

## Indice

1. [Overview e Architettura](#1-overview-e-architettura)
2. [Schema Database](#2-schema-database)
3. [Tipi TypeScript](#3-tipi-typescript)
4. [Configurazione](#4-configurazione)
5. [Specifiche Frontend](#5-specifiche-frontend)
6. [Specifiche Backend](#6-specifiche-backend)
7. [Flussi di Lavoro](#7-flussi-di-lavoro)
8. [Piano di Implementazione](#8-piano-di-implementazione)

---

## 1. Overview e Architettura

### 1.1 Descrizione Generale

Le chat rooms rappresentano la base di questo gioco di ruolo by chat. Ogni chat room corrisponde a una location dell'ambientazione di gioco. I giocatori inviano messaggi che rappresentano azioni dei loro personaggi, con supporto per:

- Tiri di dado con abilità
- Utilizzo oggetti dall'inventario
- Whisper privati tra personaggi
- Note master per gestire l'ambientazione
- Menzioni ad altri personaggi
- Tag liberi e dialoghi formattati

### 1.2 Architettura Tecnica

**Pattern**: Repository Pattern + Mapper Pattern (come il resto del progetto)

**Real-time Communication**: **Server-Sent Events (SSE)** native di SvelteKit
- Perfette per 10-20 utenti per room
- Unidirezionali server→client (sufficienti per notifiche)
- Più semplici da implementare rispetto a WebSocket full-duplex
- Invio messaggi tramite normale POST HTTP

**Connessioni Multiple**: Un utente può avere connessioni SSE aperte su più chat rooms contemporaneamente (più tab). Ogni connessione viene chiusa automaticamente dopo `CHAT_CONNECTION_INACTIVITY_HOURS` ore di inattività nella specifica chat room.

### 1.3 Tipi di Messaggi

| Tipo | Chi può inviarlo | Visibilità | Descrizione |
|------|------------------|------------|-------------|
| `public` | Tutti | Tutti nella room | Azione pubblica del personaggio |
| `offgame_note` | Tutti | Tutti nella room | Nota fuori dal gioco (stile diverso, più piccolo) |
| `whisper` | Tutti | Mittente, destinatari, MASTER/ADMIN | Sussurro privato tra personaggi |
| `master_note` | MASTER/ADMIN | Tutti nella room | Nota narrativa del master |
| `dice_roll_only` | Tutti | Tutti nella room | Solo tiro/i di dado pubblico/i |
| `dice_roll_only_whisper` | Tutti | Mittente, destinatari, MASTER/ADMIN | Solo tiro/i di dado privato/i |

**Note**:
- Se un messaggio inizia con `+`, diventa automaticamente `offgame_note` (override del tipo selezionato)
- I messaggi `dice_roll_only` e `dice_roll_only_whisper` vengono creati automaticamente quando l'utente invia solo dadi dal tab "Tiro di Dadi"

---

## 2. Schema Database

### 2.1 Tabella `location_groups`

Raggruppa le location per quartieri/aree (es. "French Quarter", "Uptown e Garden District").

```typescript
export const location_groups = mysqlTable('location_groups', {
  id: int('id').primaryKey().autoincrement(),
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description').notNull(),
  image_url: text('image_url'),
  created_at: datetime('created_at').notNull(),
  updated_at: datetime('updated_at').notNull()
}, (table) => [
  index('idx_name').on(table.name)
]);
```

**Note**:
- I location groups rappresentano i quartieri principali (French Quarter, Uptown, etc.)
- Non sono "chattabili" direttamente, servono solo per organizzare le location
- Le location vengono hardcodate nel codice, non recuperate dinamicamente dal DB

### 2.2 Tabella `locations`

```typescript
export const locations = mysqlTable('locations', {
  id: int('id').primaryKey().autoincrement(),
  location_group_id: int('location_group_id').references(() => location_groups.id, { onDelete: 'set null' }), // nullable: location senza gruppo
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description').notNull(),
  image_url: text('image_url'),
  type: mysqlEnum('type', ['public', 'private']).notNull().default('public'),
  max_message_length: int('max_message_length').default(5000),
  created_at: datetime('created_at').notNull(),
  updated_at: datetime('updated_at').notNull()
}, (table) => [
  index('idx_location_group').on(table.location_group_id),
  index('idx_type').on(table.type),
  index('idx_name').on(table.name)
]);
```

**Note**:
- `location_group_id` può essere NULL per location senza quartiere specifico
- Le location vengono hardcodate nel codice, non recuperate dinamicamente dal DB
- Seed data disponibile in: `/home/andrea/projects/shadows-of-new-orleans/docs/locations.md`

### 2.3 Tabella `chat_messages`

```typescript
export const chat_messages = mysqlTable('chat_messages', {
  id: int('id').primaryKey().autoincrement(),
  location_id: int('location_id').notNull().references(() => locations.id, { onDelete: 'cascade' }),
  character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
  message_type: mysqlEnum('message_type', [
    'public',
    'offgame_note',
    'whisper',
    'master_note',
    'dice_roll_only',
    'dice_roll_only_whisper'
  ]).notNull(),
  message: text('message').notNull(),
  character_tag: varchar('character_tag', { length: 500 }),
  message_tag: varchar('message_tag', { length: 500 }),
  status: mysqlEnum('status', ['active', 'deleted']).notNull().default('active'),
  created_at: datetime('created_at').notNull()
}, (table) => [
  index('idx_location_created').on(table.location_id, table.created_at),
  index('idx_character_id').on(table.character_id),
  index('idx_message_type').on(table.message_type),
  index('idx_status').on(table.status)
]);
```

### 2.4 Tabella `dice_rolls`

```typescript
export const dice_rolls = mysqlTable('dice_rolls', {
  id: int('id').primaryKey().autoincrement(),
  chat_message_id: int('chat_message_id').notNull().references(() => chat_messages.id, { onDelete: 'cascade' }),
  ability_id: int('ability_id').references(() => abilities.id, { onDelete: 'set null' }), // nullable: può essere tiro puro
  dice_sides: int('dice_sides').notNull().default(20),
  dice_roll_result: int('dice_roll_result').notNull(),
  ability_modifier: int('ability_modifier').default(0),
  extra_modifier: int('extra_modifier').default(0),
  total: int('total').notNull(),
  status: mysqlEnum('status', ['valid', 'canceled']).notNull().default('valid'),
  hidden: boolean('hidden').default(false), // Per master che vogliono nascondere i dadi
  created_at: datetime('created_at').notNull()
}, (table) => [
  index('idx_chat_message_id').on(table.chat_message_id),
  index('idx_ability_id').on(table.ability_id),
  index('idx_status').on(table.status)
]);
```

### 2.5 Tabella `item_usages`

```typescript
export const item_usages = mysqlTable('item_usages', {
  id: int('id').primaryKey().autoincrement(),
  chat_message_id: int('chat_message_id').notNull().references(() => chat_messages.id, { onDelete: 'cascade' }),
  character_item_id: int('character_item_id').references(() => character_items.id, { onDelete: 'set null' }), // nullable: l'oggetto può essere cancellato
  item_name: varchar('item_name', { length: 255 }).notNull(), // Salviamo il nome per storico
  quantity_used: int('quantity_used').default(1),
  created_at: datetime('created_at').notNull()
}, (table) => [
  index('idx_chat_message_id').on(table.chat_message_id),
  index('idx_character_item_id').on(table.character_item_id)
]);
```

### 2.6 Tabella `location_master_notes`

Note temporanee che i master vedono nella sidebar della chat room.

```typescript
export const location_master_notes = mysqlTable('location_master_notes', {
  id: int('id').primaryKey().autoincrement(),
  location_id: int('location_id').notNull().references(() => locations.id, { onDelete: 'cascade' }),
  note: text('note').notNull(),
  character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }), // creator
  starts_at: datetime('starts_at').notNull(),
  expires_at: datetime('expires_at'), // nullable: nota permanente finché non viene cancellata
  created_at: datetime('created_at').notNull()
}, (table) => [
  index('idx_location_dates').on(table.location_id, table.starts_at, table.expires_at),
  index('idx_character_id').on(table.character_id)
]);
```

### 2.7 Tabella `character_presence`

Traccia quali personaggi sono presenti in quali location (persistenza storica, non per stati real-time).

```typescript
export const character_presence = mysqlTable('character_presence', {
  id: int('id').primaryKey().autoincrement(),
  character_id: int('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
  location_id: int('location_id').notNull().references(() => locations.id, { onDelete: 'cascade' }),
  last_activity_at: datetime('last_activity_at').notNull(),
  entered_at: datetime('entered_at').notNull(),
  created_at: datetime('created_at').notNull(),
  updated_at: datetime('updated_at').notNull()
}, (table) => [
  uniqueIndex('unique_char_location').on(table.character_id, table.location_id),
  index('idx_location_id').on(table.location_id),
  index('idx_last_activity').on(table.last_activity_at)
]);
```

**Note**:
- Quando un personaggio entra nella pagina di una chat room, viene creato/aggiornato un record
- `last_activity_at` viene aggiornato periodicamente durante l'uso (non a ogni keystroke)
- **Alla chiusura della connessione SSE** (chiusura tab/navigazione):
  - Record rimane nel DB
  - `last_activity_at` NON viene aggiornato
  - Stato diventa "giallo" (idle) per MASTER/ADMIN, rimane "verde" per PLAYER
- **Al logout esplicito**:
  - Record viene **rimosso immediatamente** dal DB
  - Stato diventa "rosso" (offline) per tutti
- **Transizioni temporali**:
  - Dopo `CHAT_IDLE_MINUTES` (30 min) di inattività → giallo per master (se ancora connesso)
  - Dopo `CHAT_CONNECTION_INACTIVITY_MINUTES` (60 min) → rosso per tutti
  - Dopo `CHAT_PRESENCE_REMOVAL_HOURS` (12 ore) → record rimosso dal DB
- **Stati volatili** (`is_writing`, online real-time) vengono gestiti in memoria tramite `presence_store.ts` (vedi sezione 2.9)

### 2.8 Tabella `whisper_recipients`

Relazione many-to-many tra messaggi whisper e destinatari.

```typescript
export const whisper_recipients = mysqlTable('whisper_recipients', {
  id: int('id').primaryKey().autoincrement(),
  chat_message_id: int('chat_message_id').notNull().references(() => chat_messages.id, { onDelete: 'cascade' }),
  recipient_character_id: int('recipient_character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
  is_master_group: boolean('is_master_group').default(false), // true se il destinatario è "master" (tutti i master)
  created_at: datetime('created_at').notNull()
}, (table) => [
  index('idx_chat_message_id').on(table.chat_message_id),
  index('idx_recipient_character_id').on(table.recipient_character_id),
  uniqueIndex('unique_message_recipient').on(table.chat_message_id, table.recipient_character_id)
]);
```

### 2.9 Relations Drizzle

```typescript
export const location_groups_relations = relations(location_groups, ({ many }) => ({
  locations: many(locations)
}));

export const locations_relations = relations(locations, ({ one, many }) => ({
  location_group: one(location_groups, {
    fields: [locations.location_group_id],
    references: [location_groups.id]
  }),
  chat_messages: many(chat_messages),
  master_notes: many(location_master_notes),
  character_presence: many(character_presence)
}));

export const chat_messages_relations = relations(chat_messages, ({ one, many }) => ({
  location: one(locations, {
    fields: [chat_messages.location_id],
    references: [locations.id]
  }),
  character: one(characters, {
    fields: [chat_messages.character_id],
    references: [characters.id]
  }),
  dice_rolls: many(dice_rolls),
  item_usages: many(item_usages),
  whisper_recipients: many(whisper_recipients)
}));

export const dice_rolls_relations = relations(dice_rolls, ({ one }) => ({
  chat_message: one(chat_messages, {
    fields: [dice_rolls.chat_message_id],
    references: [chat_messages.id]
  }),
  ability: one(abilities, {
    fields: [dice_rolls.ability_id],
    references: [abilities.id]
  })
}));

export const item_usages_relations = relations(item_usages, ({ one }) => ({
  chat_message: one(chat_messages, {
    fields: [item_usages.chat_message_id],
    references: [chat_messages.id]
  }),
  character_item: one(character_items, {
    fields: [item_usages.character_item_id],
    references: [character_items.id]
  })
}));

export const location_master_notes_relations = relations(location_master_notes, ({ one }) => ({
  location: one(locations, {
    fields: [location_master_notes.location_id],
    references: [locations.id]
  }),
  creator: one(characters, {
    fields: [location_master_notes.character_id],
    references: [characters.id]
  })
}));

export const character_presence_relations = relations(character_presence, ({ one }) => ({
  character: one(characters, {
    fields: [character_presence.character_id],
    references: [characters.id]
  }),
  location: one(locations, {
    fields: [character_presence.location_id],
    references: [locations.id]
  })
}));

export const whisper_recipients_relations = relations(whisper_recipients, ({ one }) => ({
  chat_message: one(chat_messages, {
    fields: [whisper_recipients.chat_message_id],
    references: [chat_messages.id]
  }),
  recipient: one(characters, {
    fields: [whisper_recipients.recipient_character_id],
    references: [characters.id]
  })
}));
```

### 2.10 In-Memory Presence Store

Per gestire stati volatili come "sta scrivendo" e presenza online real-time, usiamo uno store in memoria lato server invece di scrivere continuamente nel database.

**File**: `src/lib/server/chat/presence_store.ts`

```typescript
interface PresenceData {
  character_id: number;
  location_id: number;
  is_writing: boolean;
  last_activity_at: Date;
  connection_id?: string; // SSE connection ID
}

class PresenceStore {
  private presence: Map<string, PresenceData> = new Map(); // key: "character_id:location_id"

  /**
   * Updates presence for a character in a location
   */
  upsert(character_id: number, location_id: number, data: Partial<PresenceData>): void;

  /**
   * Updates writing status
   */
  setWriting(character_id: number, location_id: number, is_writing: boolean): void;

  /**
   * Gets all characters present in a location
   */
  getByLocation(location_id: number): PresenceData[];

  /**
   * Gets specific character presence
   */
  get(character_id: number, location_id: number): PresenceData | null;

  /**
   * Removes presence (logout or disconnect)
   */
  remove(character_id: number, location_id: number): void;

  /**
   * Removes inactive presence (for cleanup job)
   */
  removeInactive(inactivity_hours: number): { character_id: number; location_id: number }[];
}

export const presenceStore = new PresenceStore();
```

**Comportamento**:
- Aggiornato ogni 2-3 secondi dal client (via POST `/writing-status`)
- Stati volatili: `is_writing`, online real-time
- In caso di crash del server, i dati si perdono (ma non è un problema critico)
- `character_presence` nel DB viene aggiornato solo periodicamente (ogni X minuti) per storico/analytics

**Comportamento alla Disconnessione**:
- **Chiusura connessione SSE** (tab chiuso, navigazione):
  - Dati rimossi immediatamente dallo store
  - `is_writing` diventa `false` subito
  - `character_presence` nel DB rimane invariato
- **Logout esplicito**:
  - Dati rimossi dallo store
  - Record rimosso dal DB (`character_presence`)

**Utilizzo**:
- WhatsApp e altre chat app usano questo pattern per "sta scrivendo..."
- Evita migliaia di write al DB per stati che cambiano frequentemente
- SSE broadcast usa i dati da questo store per notifiche real-time

---

## 3. Tipi TypeScript

**Nota su Utilities Frontend**: Per gestione stati e ottimizzazioni, utilizzare utilities da [runed.dev](https://runed.dev):
- `useIdle` - per rilevare inattività utente
- `useDebounce` - per debounce input (es. validazione stringhe speciali, writing status)

### 3.1 File: `src/lib/types/chat.ts`

```typescript
import type { Snippet } from 'svelte';

/**
 * Location group (quartiere/area)
 */
export interface LocationGroup {
  id: number;
  name: string;
  description: string;
  image_url: string | null;
  created_at: Date;
  updated_at: Date;
}

/**
 * Location (place where chat happens)
 */
export interface Location {
  id: number;
  location_group_id: number | null;
  name: string;
  description: string;
  image_url: string | null;
  type: 'public' | 'private';
  max_message_length: number;
  created_at: Date;
  updated_at: Date;

  // Relations (populated by backend)
  location_group?: LocationGroup;
}

/**
 * Message types available in chat
 */
export type MessageType =
  | 'public'
  | 'offgame_note'
  | 'whisper'
  | 'master_note'
  | 'dice_roll_only'
  | 'dice_roll_only_whisper';

/**
 * Message status
 */
export type MessageStatus = 'active' | 'deleted';

/**
 * Dice roll status
 */
export type DiceRollStatus = 'valid' | 'canceled';

/**
 * Activity status for character presence
 */
export type ActivityStatus = 'online' | 'idle' | 'offline';

/**
 * Location type
 */
export type LocationType = 'public' | 'private';

/**
 * Chat room layout modes
 */
export type ChatLayoutMode = 'standard' | 'enlarged' | 'side-by-side-left' | 'side-by-side-right' | 'compacted';

/**
 * Special string types in messages
 */
export type SpecialStringType = 'dialogue' | 'ability' | 'item' | 'mention' | 'free_tag';

/**
 * Chat message data
 */
export interface ChatMessage {
  id: number;
  location_id: number;
  character_id: number;
  message_type: MessageType;
  message: string;
  character_tag: string | null;
  message_tag: string | null;
  status: MessageStatus;
  created_at: Date;

  // Relations (populated by backend)
  character?: {
    id: number;
    name: string;
    profile_thumbnail: string | null;
  };
  dice_rolls?: DiceRoll[];
  item_usages?: ItemUsage[];
  whisper_recipients?: WhisperRecipient[];
}

/**
 * Dice roll data
 */
export interface DiceRoll {
  id: number;
  chat_message_id: number;
  ability_id: number | null;
  dice_sides: number;
  dice_roll_result: number;
  ability_modifier: number;
  extra_modifier: number;
  total: number;
  status: DiceRollStatus;
  hidden: boolean;
  created_at: Date;

  // Relations (populated by backend)
  ability?: {
    id: number;
    name: string;
    type: string;
    level: number;
    use_type: string;
  };
}

/**
 * Item usage data
 */
export interface ItemUsage {
  id: number;
  chat_message_id: number;
  character_item_id: number | null;
  item_name: string;
  quantity_used: number;
  created_at: Date;
}

/**
 * Location master note data
 */
export interface LocationMasterNote {
  id: number;
  location_id: number;
  note: string;
  created_by: number;
  starts_at: Date;
  expires_at: Date | null;
  created_at: Date;

  // Relations (populated by backend)
  creator?: {
    id: number;
    name: string;
  };
}

/**
 * Character presence data
 */
export interface CharacterPresence {
  id: number;
  character_id: number;
  location_id: number;
  is_writing: boolean;
  last_activity_at: Date;
  entered_at: Date;
  created_at: Date;
  updated_at: Date;

  // Relations (populated by backend)
  character?: {
    id: number;
    name: string;
    profile_thumbnail: string | null;
    role: 'admin' | 'player' | 'master';
  };

  // Computed fields (populated by frontend or backend)
  activity_status?: ActivityStatus;
}

/**
 * Whisper recipient data
 */
export interface WhisperRecipient {
  id: number;
  chat_message_id: number;
  recipient_character_id: number;
  is_master_group: boolean;
  created_at: Date;

  // Relations (populated by backend)
  recipient?: {
    id: number;
    name: string;
  };
}

/**
 * Parsed special string in message
 */
export interface ParsedSpecialString {
  type: SpecialStringType;
  raw: string; // Original text with delimiters
  content: string; // Content without delimiters
  start_index: number;
  end_index: number;
  is_valid: boolean;
  validation_error?: string;

  // Type-specific data
  ability_id?: number;
  item_id?: number;
  character_id?: number;
}

/**
 * Form data for sending a message
 */
export interface SendMessageFormData {
  message?: string; // Optional: if empty with dice_rolls, becomes dice_roll_only
  message_type: MessageType;
  character_tag: string;
  message_tag: string;
  whisper_recipients: number[]; // character IDs
  is_master_group_whisper: boolean;
  dice_rolls: DiceRollFormData[];
  hide_dice: boolean; // For MASTER/ADMIN
}

/**
 * Form data for a dice roll
 */
export interface DiceRollFormData {
  dice_sides: number;
  ability_id: number | null; // null for pure dice roll
  extra_modifier: number;
}

/**
 * SSE event types
 */
export type SSEEventType =
  | 'new_message'
  | 'message_deleted'
  | 'dice_roll_canceled'
  | 'character_joined'
  | 'character_writing'
  | 'character_activity_changed';

/**
 * SSE event data
 */
export interface SSEEvent {
  type: SSEEventType;
  data: unknown; // Depends on event type
  timestamp: Date;
}

/**
 * Chat room sidebar props
 */
export interface ChatRoomSidebarProps {
  location: Location;
  master_notes: LocationMasterNote[];
  characters_present: CharacterPresence[];
  current_character_id: number;
  current_character_role: 'admin' | 'player' | 'master';
  oncharacterclick: (character_id: number) => void;
  onexporthtml: (start_time?: Date) => void;
  onexportpdf?: (start_time?: Date) => void;
}

/**
 * Chat message component props
 */
export interface ChatMessageProps {
  message: ChatMessage;
  current_character_id: number;
  current_character_role: 'admin' | 'player' | 'master';
  oncharacterclick: (character_id: number) => void;
  onwhisperreply: (recipients: number[]) => void;
  oncanceldiceroll: (dice_roll_id: number) => void;
}

/**
 * Message form component props
 */
export interface MessageFormProps {
  location_id: number;
  current_character_id: number;
  current_character_role: 'admin' | 'player' | 'master';
  character_abilities: Array<{ id: number; name: string; type: string }>;
  character_items: Array<{ id: number; name: string; quantity: number; is_consumable: boolean }>;
  characters_in_location: Array<{ id: number; name: string }>;
  max_message_length: number;
  onsend: (data: SendMessageFormData) => Promise<void>;
}
```

---

## 4. Configurazione

### 4.1 Variabili d'Ambiente

Aggiungere al file `.env`:

```bash
# === Chat Configuration ===

# Pagination and history
CHAT_MESSAGES_PER_PAGE=10
CHAT_HISTORY_HOURS=3

# Connection and presence (timing in MINUTES)
CHAT_IDLE_MINUTES=30
CHAT_CONNECTION_INACTIVITY_MINUTES=60
CHAT_PRESENCE_REMOVAL_HOURS=12

# Limits (can be overridden per location in DB)
CHAT_DEFAULT_MAX_MESSAGE_LENGTH=5000
CHAT_MAX_SPECIAL_STRINGS=50
CHAT_MAX_ITEM_USES_PER_MESSAGE=10

# Retry configuration
CHAT_SEND_MAX_RETRIES=3
CHAT_SEND_RETRY_DELAY_MS=1000
```

### 4.2 File: `src/lib/config/chat.ts`

```typescript
/**
 * Get chat configuration from environment variables
 */
export const getChatConfig = () => ({
  messages_per_page: parseInt(process.env.CHAT_MESSAGES_PER_PAGE || '10'),
  history_hours: parseInt(process.env.CHAT_HISTORY_HOURS || '3'),
  idle_minutes: parseInt(process.env.CHAT_IDLE_MINUTES || '30'),
  connection_inactivity_minutes: parseInt(process.env.CHAT_CONNECTION_INACTIVITY_MINUTES || '60'),
  presence_removal_hours: parseInt(process.env.CHAT_PRESENCE_REMOVAL_HOURS || '12'),
  default_max_message_length: parseInt(process.env.CHAT_DEFAULT_MAX_MESSAGE_LENGTH || '5000'),
  max_special_strings: parseInt(process.env.CHAT_MAX_SPECIAL_STRINGS || '50'),
  max_item_uses_per_message: parseInt(process.env.CHAT_MAX_ITEM_USES_PER_MESSAGE || '10'),
  send_max_retries: parseInt(process.env.CHAT_SEND_MAX_RETRIES || '3'),
  send_retry_delay_ms: parseInt(process.env.CHAT_SEND_RETRY_DELAY_MS || '1000')
});

export type ChatConfig = ReturnType<typeof getChatConfig>;
```

---

## 5. Specifiche Frontend

### 5.1 Struttura Componenti

```
src/lib/components/chat/
├── chat_room.svelte              # Container principale della chat room
├── chat_room_sidebar.svelte      # Sidebar con info location e personaggi presenti
├── chat_messages_list.svelte     # Lista messaggi con scroll infinito
├── chat_message.svelte           # Singolo messaggio
├── message_form.svelte           # Form principale (gestisce tab)
├── message_form_action_tab.svelte    # Tab per scrivere azione
├── message_form_dice_tab.svelte      # Tab per tiri di dado puri
├── message_toolbar.svelte        # Pulsanti per inserire stringhe speciali
├── dice_roll_display.svelte      # Visualizzazione singolo tiro di dado
├── parsed_message.svelte         # Messaggio con stringhe speciali formattate
├── special_string_validator.svelte.ts # Singleton per validazione real-time
└── chat_sse_manager.svelte.ts    # Singleton per gestione SSE

src/lib/components/
└── mobile_drawer.svelte          # Drawer riusabile per mobile
```

### 5.2 Componente Mobile Drawer Riusabile

**File**: `src/lib/components/mobile_drawer.svelte`

Componente drawer universale per mobile con gesture support, utilizzabile per:
- Form chat (bottom drawer con swipe-up)
- Sidebar chat (right drawer)
- Main menu (left/bottom drawer)

#### 5.2.1 Props Interface

```typescript
interface MobileDrawerProps {
  // Direzione apertura drawer
  direction: 'bottom' | 'left' | 'right' | 'top';

  // Snap points in percentuale viewport (es. [30, 60, 90])
  // Drawer si ferma a questi punti durante lo swipe
  // Minimo 1 snap point richiesto
  snap_points: number[];

  // Index dello snap point iniziale (default: -1, chiuso sotto il minimo)
  initial_snap_index?: number;

  // Colore personalizzato per la linguetta
  tab_color?: string;

  // Posizione linguetta lungo il bordo (0-100%, default: 50 = centrata)
  tab_position?: number;

  // Mostra overlay scuro dietro il drawer quando aperto (default: true)
  show_overlay?: boolean;

  // Callbacks
  onopen?: () => void;
  onclose?: () => void;
  onswipe?: (progress: number) => void; // 0-1 durante lo swipe
  onsnapchange?: (snap_index: number) => void;

  // Contenuto drawer
  children: Snippet<[]>;

  // Contenuto linguetta personalizzato (icona, testo, etc.)
  tab_content?: Snippet<[]>;
}
```

#### 5.2.2 API Programmatica

Il componente espone metodi tramite binding:

```typescript
class MobileDrawerAPI {
  /**
   * Opens drawer to specific snap point index
   */
  open(snap_index?: number): void;

  /**
   * Closes drawer
   */
  close(): void;

  /**
   * Snaps to specific snap point
   */
  snapTo(snap_index: number): void;

  /**
   * Toggles drawer between closed and first snap point
   */
  toggle(): void;

  /**
   * Returns current snap index (-1 if closed)
   */
  getCurrentSnap(): number;
}
```

**Utilizzo**:
```svelte
<script>
  let drawer_api: MobileDrawerAPI;
</script>

<MobileDrawer bind:this={drawer_api} direction="bottom" snap_points={[90]}>
  {#snippet children()}
    <!-- Contenuto -->
  {/snippet}
</MobileDrawer>

<button onclick={() => drawer_api.open()}>Apri</button>
```

#### 5.2.3 Specifiche Implementazione

**Touch Gestures**:
- `touchstart`: registra posizione iniziale
- `touchmove`: aggiorna posizione drawer in real-time
- `touchend`: snap al punto più vicino o chiude se swipe veloce
- Supporto velocità swipe (flick gesture)

**Animazioni**:
- CSS transitions per snap fluidi
- `transform: translate` per performance (no reflow)
- Durata transition: 300ms con easing

**Overlay**:
- Backdrop scuro (opacity 0.5) quando `show_overlay: true`
- Click overlay chiude drawer
- Z-index gestito correttamente

**Snap Logic**:
- Calcola punto più vicino basato su posizione finale swipe
- Se velocità swipe > threshold: snap al punto successivo nella direzione
- Se swipe sotto minimo snap point: chiude drawer

**Linguetta**:
- Posizionata sul bordo opposto alla direzione (es. bottom drawer → linguetta in alto)
- Click linguetta: toggle drawer
- Swipe da linguetta: apre drawer
- Personalizzabile con `tab_content` snippet

**Ottimizzazioni**:
- `useDebounce` da runed.dev per limitare aggiornamenti durante swipe
- `requestAnimationFrame` per animazioni fluide
- Cleanup event listeners in `onDestroy`

#### 5.2.4 Casi d'Uso nel Progetto

**1. Form Chat Mobile**:
```svelte
<MobileDrawer
  direction="bottom"
  snap_points={[90]}
  tab_color="var(--color-primary)"
  show_overlay={true}
  onopen={() => console.log('Form aperto')}
>
  {#snippet tab_content()}
    <Icon name="pencil" />
  {/snippet}
  {#snippet children()}
    <MessageForm ... />
  {/snippet}
</MobileDrawer>
```

**2. Sidebar Chat Mobile**:
```svelte
<MobileDrawer
  direction="right"
  snap_points={[30, 70]}
  tab_color="var(--color-secondary)"
  tab_position={30}
  onopen={() => main_menu_drawer.close()}
>
  {#snippet tab_content()}
    <Icon name="info" />
  {/snippet}
  {#snippet children()}
    <ChatRoomSidebar ... />
  {/snippet}
</MobileDrawer>
```

**3. Main Menu Mobile**:
```svelte
<MobileDrawer
  direction="left"
  snap_points={[80]}
  tab_position={20}
  onopen={() => chat_sidebar_drawer.close()}
>
  {#snippet tab_content()}
    <Icon name="menu" />
  {/snippet}
  {#snippet children()}
    <MainMenu ... />
  {/snippet}
</MobileDrawer>
```

**Chiusura Reciproca**: La logica per chiudere un drawer quando si apre l'altro viene gestita nel componente parent tramite i callback `onopen`.

### 5.3 Form di Invio Messaggi

#### 5.3.1 Sistema a Tab

Il form è diviso in **due tab**:

1. **Tab "Azione"**: per scrivere messaggi con testo
   - Textarea grande per l'azione
   - Campo piccolo per tag personaggio
   - Campo lungo per tag azione
   - Sezione whisper (collassabile)
   - Menu a tendina tipo messaggio
   - Pulsantiera con shortcut
   - Pulsante "Invia"

2. **Tab "Tiro di Dadi"**: per inviare solo tiri di dado puri
   - Lista di tiri di dado configurabili (facce + modificatore extra)
   - Pulsante "Aggiungi tiro"
   - Pulsante "Invia"
   - TUTTI gli input per scrivere testo spariscono
   - **Sezione whisper presente anche qui** (per `dice_roll_only_whisper`)

**Comportamento**:
- Quando si passa da un tab all'altro, il contenuto NON viene perso
- Il pulsante "Invia" in ogni tab mostra chiaramente cosa si sta per inviare
- Se si è nel tab "Tiro di Dadi" e si invia, il messaggio sarà di tipo `dice_roll_only` (o `dice_roll_only_whisper` se whisper attivo)

#### 5.2.2 Campo Textarea per Azione

**Validazione Real-time delle Stringhe Speciali**:

| Delimitatori | Tipo | Validazione | Azione Collaterale |
|--------------|------|-------------|-------------------|
| `«...»` | Dialogo | Nessuna | Nessuna |
| `[...]` | Abilità | Deve esistere e essere posseduta dal personaggio | Aggiunge automaticamente un tiro di dado alla lista |
| `{...}` | Oggetto | Deve esistere nell'inventario del personaggio | Toast: "Oggetto {nome} verrà consumato" (solo se consumabile) |
| `@...@` | Menzione | Personaggio deve esistere nel DB | Nessuna |
| `<...>` | Tag libero | Nessuna | Nessuna |

**Comportamento**:
- La validazione avviene **durante la digitazione** (debounce 300ms)
- Anche al **paste** di testo
- Stringhe invalide vengono evidenziate con bordo rosso e icona di pericolo
- Il pulsante "Invia" viene disabilitato se ci sono errori, e **un testo vicino al pulsante spiega il perché è disabilitato** (es. "Oggetto X non posseduto", "Abilità Y non disponibile")
- Le stringhe speciali (tranne dialogo) possono essere **nidificate dentro i dialoghi** e mantengono la loro formattazione

**Eccezioni per MASTER/ADMIN con `master_note`**:
- `{OGGETTO}`: può scrivere qualsiasi cosa, nessun controllo
- `[ABILITÀ]`: può usare tutte le abilità esistenti, non solo quelle possedute

**Override automatico**:
- Se il messaggio inizia con `+`, diventa automaticamente `offgame_note` (indipendentemente dal tipo selezionato nel menu)

**Limite di stringhe speciali**:
- Massimo `CHAT_MAX_SPECIAL_STRINGS` per messaggio (default: 50)
- Se `[ABILITÀ]` appare più volte con lo stesso nome, il tiro di dado viene aggiunto **una sola volta**
- Se `{OGGETTO}` appare più volte, il consumo si cumula (configurabile: `CHAT_MAX_ITEM_USES_PER_MESSAGE`)

**Gestione Oggetti Consumabili vs Non-Consumabili**:
- **Oggetti consumabili** (`is_consumable: true`):
  - La quantità viene controllata prima dell'uso
  - Toast: "Oggetto {nome} verrà consumato"
  - La quantità viene decrementata dopo l'invio del messaggio
- **Oggetti non consumabili** (`is_consumable: false`):
  - Possono essere sempre usati senza controlli di quantità
  - Nessun toast di consumo
  - La quantità NON viene decrementata
  - Nel sistema viene registrato `requested_quantity: 0` per indicare che non va consumato

**Contatore Caratteri**:
- Sotto la textarea è presente una label (non progress bar) che mostra: `[caratteri-attuali] / [max-message-length]`
- **Colore normale** (grigio/nero): fino al 90% del limite
- **Colore giallo**: quando supera il 90% del limite (es. 4500/5000)
- **Colore rosso**: quando supera il 100% del limite
- Il pulsante "Invia" viene disabilitato quando il limite è superato

#### 5.3.3 Pulsantiera Shortcut

Pulsanti collassabili per inserire rapidamente stringhe speciali:

1. **Dialogo**: inserisce `«»` e posiziona il cursore in mezzo
2. **Usa Oggetto**:
   - PLAYER: autocomplete con oggetti posseduti (aperto in **modal** per mobile-friendly)
   - MASTER in `master_note`: campo di testo libero
   - Inserisce `{NOME_OGGETTO}` alla fine del testo
3. **Usa Abilità**:
   - PLAYER: menu con abilità attive possedute (raggruppate per tipo, aperto in **modal**)
   - MASTER in `master_note`: menu con tutte le abilità attive esistenti (in **modal**)
   - Inserisce `[NOME_ABILITÀ]` alla fine del testo
   - Aggiunge automaticamente un tiro di dado alla lista
4. **Menziona**: autocomplete con tutti i personaggi nel DB (in **modal**), inserisce `@NOME@`
5. **Tag Libero**: inserisce `<>` e posiziona il cursore in mezzo

**Nota**: Gli autocomplete (oggetti, abilità, personaggi) si aprono in modal invece che dropdown in-page per facilitare l'uso su dispositivi mobile.

#### 5.3.4 Sezione Whisper

- Nascosta di default, attivabile con pulsante "Sussurra"
- Quando attiva: bordo tratteggiato colorato attorno alla textarea
- Campo autocomplete per selezionare destinatari
- Destinatari selezionati mostrati come `<Label>` con `x` per rimuovere
- Opzione speciale: `master` (invia a tutti i MASTER/ADMIN)

**Risposta a Whisper**:
- Ogni messaggio whisper ha un pulsante "Rispondi"
- Pre-compila la sezione whisper con gli stessi destinatari

#### 5.3.5 Menu a Tendina Tipo Messaggio

Opzioni disponibili:
- `public` (tutti)
- `offgame_note` (tutti)
- `whisper` (tutti, richiede almeno un destinatario)
- `master_note` (solo MASTER/ADMIN)

**Nota**: se il messaggio inizia con `+`, diventa `offgame_note` comunque.

#### 5.3.6 Checkbox "Nascondi Dadi" (MASTER/ADMIN)

Solo per MASTER/ADMIN: checkbox per nascondere i risultati dei tiri di dado. I dadi vengono comunque salvati ma con `hidden: true`.

### 5.4 Visualizzazione Messaggi

#### 5.4.1 Componente Singolo Messaggio

Ogni messaggio (tranne `master_note`) mostra:

1. **Thumbnail personaggio** (cliccabile → apre modal scheda)
2. **Nome personaggio** (cliccabile → attiva whisper verso quel personaggio)
3. **Orario invio** (formato `HH:mm`)
4. **Tag personaggio** (può contenere link `(testo)[URL]`)
5. **Tag azione** (può contenere link `(testo)[URL]`)
6. **Messaggio formattato** con stringhe speciali:
   - `«Dialoghi»`: stile diverso (es. corsivo)
   - `[Abilità]`: grassetto + colore distintivo + **popover con descrizione** al hover (desktop) o click (mobile), simile agli oggetti
   - `{Oggetti}`: badge + popover con descrizione al hover (desktop) o click (mobile)
   - `@Menzioni@`: cliccabili → apre modal scheda personaggio
   - `<Tag liberi>`: stile distintivo
7. **Lista destinatari** (se whisper):
   - Mostra lista nomi destinatari: "A: [Nome1], [Nome2], master"
   - Stile distintivo per indicare che è un whisper
8. **Lista tiri di dado** (se presenti):
   - Tipo tiro (puro / con abilità)
   - Abilità usata
   - Risultato dado
   - Modificatori (abilità, extra)
   - Totale
   - Se MASTER/ADMIN: pulsante "Annulla tiro"
   - Tiri annullati: barrati
9. **Action Bar** (menu dropdown/popover):
   - Icona tre puntini che apre menu con azioni disponibili
   - Azioni mostrate in base al ruolo del personaggio loggato:
     - "Rispondi whisper" (se messaggio whisper)
     - "Cancella messaggio" (solo MASTER/ADMIN)
     - "Copia testo"
     - "Segnala" (opzionale)

**Evidenziazione menzioni**:
- Se il personaggio loggato viene menzionato (`@NOME@`), il messaggio ha uno sfondo colorato distintivo

**Stili per Tipo Messaggio**:
- `public`: stile standard
- `offgame_note`: testo più piccolo, colore grigio
- `whisper`: bordo tratteggiato, sfondo leggermente colorato
- `master_note`: stile narrativo, sfondo distintivo, nessun thumbnail/nome (o icona speciale)
- `dice_roll_only`: mostra solo i dadi, messaggio minimale
- `dice_roll_only_whisper`: come sopra ma con stile whisper

#### 5.4.2 Lista Messaggi con Scroll Infinito

**Caricamento Iniziale**:
- Ultimi `CHAT_MESSAGES_PER_PAGE` messaggi (deciso dal server)
- Solo messaggi più recenti di `CHAT_HISTORY_HOURS` ore (deciso dal server)

**Caricamento Precedenti** (verso l'alto):
- Desktop: scroll oltre il limite superiore
- Mobile: pull-to-refresh
- Si ferma al primo messaggio più vecchio di `CHAT_HISTORY_HOURS` ore

**Auto-scroll**:
- Quando arriva un nuovo messaggio (SSE), la lista scrolla automaticamente in basso
- Se l'utente ha scrollato manualmente verso l'alto, l'auto-scroll viene temporaneamente disabilitato (finché non torna in fondo)
- **Pulsante FAB** (Floating Action Button): posizionato nella sezione messaggi, permette di tornare immediatamente in basso al messaggio più recente con un click

**Loading indicator**:
- Spinner visibile quando si caricano nuovi messaggi

#### 5.4.3 Layout Responsive

**Desktop**:

1. **Standard** (default):
   - Griglia 2 colonne
   - Colonna sinistra (70%):
     - Riga superiore (80%): lista messaggi
     - Riga inferiore (20%): form invio
   - Colonna destra (30%): sidebar

2. **Enlarged**:
   - Come standard ma form invio occupa 50% altezza

3. **Side-by-side-left**:
   - Griglia 3 colonne
   - Colonna 1 (25%): form invio (100% altezza)
   - Colonna 2 (50%): lista messaggi (100% altezza)
   - Colonna 3 (25%): sidebar

4. **Side-by-side-right**:
   - Come side-by-side-left ma form e lista invertiti

**Mobile**:
- Solo layout **compacted**:
  - Lista messaggi occupa tutto lo schermo in fullscreen
  - **Form invio**: drawer bottom (`<MobileDrawer direction="bottom">`)
    - Linguetta con icona matita in basso viewport
    - Swipe-up per aprire
    - Occupa 90-95% viewport quando aperto (snap point)
    - Click linguetta o swipe per aprire/chiudere
  - **Sidebar chat**: drawer right (`<MobileDrawer direction="right">`)
    - Linguetta a destra alla stessa altezza della linguetta main menu
    - Colore diverso dal main menu
    - Quando si apre, chiude automaticamente il main menu (e viceversa)
    - Snap points configurabili (es. 30%, 70%)

### 5.5 Sidebar Chat Room

Contiene:

1. **Nome location** (sopra all'immagine)
2. **Immagine location** (se presente)
3. **Pulsante "Modifica Location"** (solo MASTER/ADMIN, sotto all'immagine)
4. **Descrizione location** (testo lungo, collassabile: prime righe visibili, espandibile)
5. **Switch "Muta Notifiche"**:
   - Permette di mutare notifiche push per questa location specifica
   - Stato salvato in `settingsManager.chat_muted_locations: number[]` (localStorage)
   - Sincronizzato con DB (tabella `user_settings` o `character_settings`)
   - Quando mutato, nessuna notifica browser per messaggi in questa location
6. **Master Notes** (notifiche temporanee):
   - Mostrate solo se `NOW >= starts_at AND (expires_at IS NULL OR NOW <= expires_at)`
   - Stile evidenziato
7. **Limite caratteri location**: badge con valore `max_message_length`
8. **Pulsante "Esporta Chat"**:
   - Chiede orario di partenza (default: inizio sessione)
   - Opzioni: HTML, PDF (se implementato)
9. **Lista personaggi presenti**:
   - Solo nome (NO thumbnail)
   - Icona "copia" per copiare il tag `@NOME@`
   - Nome cliccabile → apre modal scheda personaggio

   **MASTER/ADMIN vedono**:
   - Icona matita se `is_writing: true` (da `presenceStore`, scompare subito alla disconnessione)
   - **Pallino colorato per status attività**:
     - **Verde (online)**: connesso (SSE attivo) E ultima attività < `CHAT_IDLE_MINUTES` (30 min)
     - **Giallo (idle)**:
       - Disconnesso (SSE chiuso) MA ultima attività < `CHAT_CONNECTION_INACTIVITY_MINUTES` (60 min)
       - OPPURE connesso ma inattivo (>= `CHAT_IDLE_MINUTES` minuti)
     - **Rosso (offline)**: ultima attività >= `CHAT_CONNECTION_INACTIVITY_MINUTES` (60 min)

   **PLAYER vedono**:
   - **NON vedono** icona matita
   - **NON vedono** stato giallo (idle)
   - **Pallino colorato semplificato**:
     - **Verde (online)**: ultima attività < `CHAT_CONNECTION_INACTIVITY_MINUTES` (60 min)
       - *Include utenti disconnessi ma ancora "recenti"*
     - **Rosso (offline)**: ultima attività >= `CHAT_CONNECTION_INACTIVITY_MINUTES` (60 min)

   **Nota**: I player vedono "verde" anche se l'utente ha chiuso la chat, finché non passa il timeout di 60 minuti.

### 5.6 Gestione Errori e Retry

**Errori di Validazione Client**:
- Stringhe speciali invalide → evidenziate in rosso, invio disabilitato
- Lunghezza messaggio > max → alert, invio disabilitato
- Whisper senza destinatari → alert, invio disabilitato

**Errori di Invio**:
- Retry automatico con backoff esponenziale:
  - Retry 1: dopo `CHAT_SEND_RETRY_DELAY_MS` ms (default: 1s)
  - Retry 2: dopo `CHAT_SEND_RETRY_DELAY_MS * 2` ms (2s)
  - Retry 3: dopo `CHAT_SEND_RETRY_DELAY_MS * 4` ms (4s)
- Durante i retry: spinner + testo "Invio in corso..."
- Dopo 3 fallimenti: alert "Qualcosa è andato storto", messaggio rimane nella textarea per correzione manuale

**Errori di Validazione Server**:
- Oggetto non posseduto / quantità insufficiente → alert, messaggio rimane in textarea
- Abilità non posseduta → alert, messaggio rimane in textarea

### 5.8 SSE (Server-Sent Events)

#### 5.8.1 Endpoint SSE

`GET /api/chat/[location_id]/stream`

Query params:
- `character_id`: ID del personaggio loggato

**Eventi inviati**:

```typescript
// Nuovo messaggio nella chat room
{
  event: 'new_message',
  data: ChatMessage // JSON completo con relations
}

// Messaggio cancellato (soft delete)
{
  event: 'message_deleted',
  data: { message_id: number }
}

// Tiro di dado annullato
{
  event: 'dice_roll_canceled',
  data: { dice_roll_id: number, message_id: number }
}

// Personaggio entrato nella location
{
  event: 'character_joined',
  data: CharacterPresence
}

// Personaggio sta scrivendo (solo per MASTER/ADMIN)
{
  event: 'character_writing',
  data: { character_id: number, is_writing: boolean }
}

// Status attività personaggio cambiato
{
  event: 'character_activity_changed',
  data: {
    character_id: number,
    activity_status: 'online' | 'idle' | 'offline',
    has_connection: boolean // true se SSE attivo, false se disconnesso
  }
}
```

**Nota**: L'evento `character_left` è stato rimosso. Le disconnessioni vengono gestite tramite `character_activity_changed` con status `idle` o `offline`.

#### 5.8.2 Client SSE Manager

File: `src/lib/components/chat/chat_sse_manager.svelte.ts`

Singleton che gestisce la connessione SSE:

```typescript
class ChatSSEManager {
  private connections: Map<number, EventSource> = new Map();
  private event_handlers: Map<number, Array<(event: SSEEvent) => void>> = new Map();

  /**
   * Opens SSE connection to a location
   */
  connect(location_id: number, character_id: number): void;

  /**
   * Closes SSE connection to a location (tab close, navigation)
   * NON rimuove da character_presence DB
   */
  disconnect(location_id: number): void;

  /**
   * Explicit logout from chat room
   * Calls DELETE /api/chat/[location_id]/presence/[character_id]
   */
  logout(location_id: number, character_id: number): Promise<void>;

  /**
   * Subscribe to events for a location
   */
  on(location_id: number, handler: (event: SSEEvent) => void): () => void;

  /**
   * Send "is_writing" status update
   */
  setWritingStatus(location_id: number, is_writing: boolean): Promise<void>;
}
```

**Gestione Disconnessione**:
- `disconnect()`: chiamato alla chiusura tab/navigazione, rimuove solo dati in-memory
- `logout()`: chiamato al logout esplicito, rimuove anche da DB tramite DELETE endpoint
- Il server NON chiude più automaticamente le connessioni SSE per inattività

### 5.9 Notifiche Browser

#### 5.9.1 Notifiche Push

Quando arriva un nuovo messaggio in una chat room dove l'utente è presente ma NON sta visualizzando quella tab:

- Controllare **DUE condizioni**:
  1. Le notifiche browser sono abilitate (`Notification.permission === 'granted'`)
  2. Le notifiche chat sono attive in settings (`settingsManager.getSettings().chat_notifications_enabled === true`)
  3. La location specifica NON è mutata (`!settingsManager.getSettings().chat_muted_locations.includes(location_id)`)
- Se tutte vere → invia notifica push:
  ```
  Titolo: Nuovo messaggio in [LOCATION_NAME]
  Corpo: [CHARACTER_NAME]: [Prime 50 caratteri del messaggio]...
  ```
- Click sulla notifica → porta l'utente alla chat room

#### 5.9.2 Badge/Contatori

- Sulla navbar del sito: badge rosso con numero di messaggi non letti
- Nella lista delle location (mappa): badge su location con nuovi messaggi

### 5.10 Esportazione Chat

#### 5.10.1 Esportazione HTML

**Flusso**:
1. Utente clicca "Esporta Chat" nella sidebar
2. Modal chiede orario di partenza (default: `NOW - CHAT_HISTORY_HOURS`)
3. Richiesta a `/api/chat/[location_id]/export/html?start_time=[ISO_DATE]`
4. Backend restituisce HTML standalone con CSS inline
5. Browser scarica file `chat_[location_name]_[timestamp].html`

**Contenuto HTML**:
- Titolo: nome location
- Descrizione location
- Lista messaggi con tutti i dati (thumbnail, nome, orario, testo formattato, dadi)
- Messaggi soft-deleted NON inclusi

#### 5.10.2 Esportazione PDF (Opzionale)

Stesso flusso ma endpoint `/api/chat/[location_id]/export/pdf`

Libreria suggerita: `pdfkit` o conversione HTML→PDF con `puppeteer`

---

## 6. Specifiche Backend

### 6.1 Repositories

#### 6.1.1 `LocationRepository`

Estende `BaseRepository<Location>`

Metodi:
- `findById(id: number): Promise<Location | null>`
- `findByType(type: LocationType): Promise<Location[]>`
- `create(data: Omit<Location, 'id' | 'created_at' | 'updated_at'>): Promise<Location>`
- `update(id: number, data: Partial<Location>): Promise<Location>`

#### 6.1.2 `ChatMessageRepository`

Estende `BaseRepository<ChatMessage>`

Metodi:
- `findByLocationPaginated(location_id: number, limit: number, before_id?: number, history_hours?: number): Promise<ChatMessage[]>`
  - Carica messaggi paginati, con relations (character, dice_rolls, item_usages, whisper_recipients)
  - Solo messaggi con `status: 'active'`
  - Solo messaggi più recenti di `history_hours` ore
  - Ordinati per `created_at DESC`
  - Se `before_id` specificato, carica messaggi più vecchi di quel messaggio

- `create(data: CreateChatMessageData): Promise<ChatMessage>`
  - Crea messaggio + relazioni (dice_rolls, item_usages, whisper_recipients) in transazione

- `softDelete(id: number): Promise<void>`
  - Imposta `status: 'deleted'`

- `findForExport(location_id: number, start_time: Date, end_time?: Date): Promise<ChatMessage[]>`
  - Carica tutti i messaggi nel range temporale (senza limit)
  - Include relations complete
  - Solo `status: 'active'`

#### 6.1.3 `DiceRollRepository`

Estende `BaseRepository<DiceRoll>`

Metodi:
- `cancel(id: number): Promise<void>`
  - Imposta `status: 'canceled'`

#### 6.1.4 `CharacterPresenceRepository`

Estende `BaseRepository<CharacterPresence>`

Metodi:
- `upsert(character_id: number, location_id: number): Promise<CharacterPresence>`
  - Crea o aggiorna record (update `last_activity_at`)

- `updateActivity(character_id: number, location_id: number): Promise<void>`
  - Aggiorna solo `last_activity_at`

- `updateWritingStatus(character_id: number, location_id: number, is_writing: boolean): Promise<void>`
  - Aggiorna `is_writing` e `last_activity_at`

- `findByLocation(location_id: number): Promise<CharacterPresence[]>`
  - Include relation `character`

- `removeInactive(hours: number): Promise<void>`
  - Rimuove record con `last_activity_at` più vecchio di `hours` ore

- `remove(character_id: number, location_id: number): Promise<void>`
  - Rimuove record specifico (logout)

#### 6.1.5 `LocationMasterNoteRepository`

Estende `BaseRepository<LocationMasterNote>`

Metodi:
- `findActiveByLocation(location_id: number): Promise<LocationMasterNote[]>`
  - Solo note con `starts_at <= NOW AND (expires_at IS NULL OR expires_at >= NOW)`

- `create(data: CreateLocationMasterNoteData): Promise<LocationMasterNote>`

- `delete(id: number): Promise<void>`

### 6.2 Mappers

#### 6.2.1 `ChatMessageMapper`

```typescript
class ChatMessageMapper {
  /**
   * Maps DB row to ChatMessage object with relations
   */
  static toDomain(row: DBChatMessage, relations?: {
    character?: DBCharacter;
    dice_rolls?: DBDiceRoll[];
    item_usages?: DBItemUsage[];
    whisper_recipients?: DBWhisperRecipient[];
  }): ChatMessage;

  /**
   * Maps ChatMessage object to DB insert data
   */
  static toPersistence(domain: Omit<ChatMessage, 'id' | 'created_at'>): DBChatMessageInsert;
}
```

Simili per altri entities.

### 6.3 Validazione e Parsing

#### 6.3.1 `MessageValidator`

File: `src/lib/server/chat/message_validator.ts`

```typescript
class MessageValidator {
  /**
   * Validates message before saving
   */
  static async validate(
    message: SendMessageFormData,
    character_id: number,
    location_id: number
  ): Promise<ValidationResult>;

  /**
   * Parses special strings in message text
   */
  static parseSpecialStrings(text: string): ParsedSpecialString[];

  /**
   * Validates abilities in message
   */
  private static async validateAbilities(
    abilities: string[],
    character_id: number,
    is_master_note: boolean
  ): Promise<ValidationError[]>;

  /**
   * Validates items in message
   */
  private static async validateItems(
    items: string[],
    character_id: number,
    is_master_note: boolean
  ): Promise<ValidationError[]>;

  /**
   * Validates mentions in message
   */
  private static async validateMentions(
    mentions: string[]
  ): Promise<ValidationError[]>;

  /**
   * Checks message length against location limit
   */
  private static async validateLength(
    message: string,
    location_id: number
  ): Promise<ValidationError | null>;
}
```

#### 6.3.2 `DiceRollCalculator`

File: `src/lib/server/chat/dice_roll_calculator.ts`

```typescript
class DiceRollCalculator {
  /**
   * Rolls dice and calculates total with modifiers
   */
  static async rollDice(
    dice_sides: number,
    ability_id: number | null,
    character_id: number,
    extra_modifier: number
  ): Promise<DiceRollResult>;

  /**
   * Gets ability modifier for character at current level
   */
  private static async getAbilityModifier(
    ability_id: number,
    character_id: number
  ): Promise<number>;

  /**
   * Generates random dice roll
   */
  private static roll(sides: number): number;
}

interface DiceRollResult {
  dice_sides: number;
  dice_roll_result: number;
  ability_modifier: number;
  extra_modifier: number;
  total: number;
}
```

#### 6.3.3 `ItemConsumptionManager`

File: `src/lib/server/chat/item_consumption_manager.ts`

```typescript
class ItemConsumptionManager {
  /**
   * Consumes items mentioned in message (for PLAYER characters)
   */
  static async consumeItems(
    item_names: string[],
    character_id: number
  ): Promise<ItemUsage[]>;

  /**
   * Checks if character has enough quantity of items
   */
  static async checkAvailability(
    item_names: string[],
    character_id: number
  ): Promise<AvailabilityCheck>;
}

interface AvailabilityCheck {
  available: boolean;
  missing_items: Array<{ name: string; required: number; available: number }>;
}
```

### 6.4 API Endpoints

#### 6.4.1 `POST /api/chat/[location_id]/messages`

**Request Body**:
```typescript
SendMessageFormData
```

**Response**:
```typescript
{
  success: true,
  data: ChatMessage // Include relations
}
```

**Flusso**:
1. Autenticazione (Lucia session)
2. Validazione dati (MessageValidator)
3. Parsing stringhe speciali
4. **Per PLAYER**:
   - Controllo possesso abilità
   - Controllo possesso oggetti
   - Consumo oggetti consumabili (ItemConsumptionManager)
5. **Per MASTER in master_note**:
   - Abilità devono esistere ma non essere possedute
   - Oggetti possono non esistere, non vengono consumati
6. Calcolo tiri di dado (DiceRollCalculator)
7. **Auto-add dice rolls per abilità nel testo**:
   - Se `[ABILITÀ]` nel messaggio ma non in `dice_rolls` → aggiungi automaticamente
8. Salvataggio in transazione:
   - Insert `chat_messages`
   - Insert `dice_rolls`
   - Insert `item_usages`
   - Insert `whisper_recipients` (se whisper)
   - Update `character_items` (decrementa quantity per consumabili)
9. Broadcast SSE `new_message` ai client connessi:
   - `public`, `offgame_note`, `master_note`: tutti i presenti
   - `whisper`, `dice_roll_only_whisper`: mittente + destinatari + MASTER/ADMIN presenti
10. Update `character_presence.last_activity_at`

**Errori**:
- `422`: validazione fallita (dettagli nell'error message)
- `403`: personaggio non ha permessi
- `404`: location non trovata
- `500`: errore server

#### 6.4.2 `GET /api/chat/[location_id]/messages`

**Query Params**:
- `before_id` (optional): ID del messaggio prima del quale caricare (per pagination)

**Note**: `limit` e `history_hours` sono decisi dal server usando i valori configurati (`CHAT_MESSAGES_PER_PAGE` e `CHAT_HISTORY_HOURS`), non passati dal client.

**Response**:
```typescript
{
  success: true,
  data: {
    messages: ChatMessage[], // Include relations
    has_more: boolean
  }
}
```

**Flusso**:
1. Autenticazione
2. Controllo che personaggio sia presente in quella location (o sia MASTER/ADMIN)
3. Query repository con filters
4. **Filtro visibilità whisper**:
   - Se messaggio è `whisper` o `dice_roll_only_whisper`:
     - Includi solo se personaggio è mittente, destinatario, o MASTER/ADMIN
5. Return paginated results

#### 6.4.3 `DELETE /api/chat/[location_id]/messages/[message_id]`

**Response**:
```typescript
{
  success: true
}
```

**Flusso**:
1. Autenticazione
2. **Solo MASTER/ADMIN** possono cancellare
3. Soft delete: `status: 'deleted'`
4. Broadcast SSE `message_deleted`

#### 6.4.4 `PATCH /api/chat/[location_id]/dice-rolls/[dice_roll_id]/cancel`

**Response**:
```typescript
{
  success: true
}
```

**Flusso**:
1. Autenticazione
2. **Solo MASTER/ADMIN** possono annullare
3. Update: `status: 'canceled'`
4. Broadcast SSE `dice_roll_canceled`

#### 6.4.5 `GET /api/chat/[location_id]/stream` (SSE)

**Query Params**:
- `character_id`: ID del personaggio loggato

**Response**: Stream SSE

**Flusso**:
1. Autenticazione
2. Crea connessione SSE per quella location
3. Salva riferimento in memory store (con character_id)
4. Upsert `character_presence` (crea/aggiorna presenza)
5. Broadcast SSE `character_joined` agli altri presenti
6. Invia eventi man mano che arrivano
7. **Cleanup alla chiusura connessione SSE** (tab chiuso, navigazione):
   - Rimuovi connessione da `sseStore` (in-memory)
   - Rimuovi presenza da `presenceStore` (in-memory)
   - `is_writing` diventa `false` immediatamente
   - **NON** rimuovere record da `character_presence` DB
   - **NON** aggiornare `last_activity_at`
   - Broadcast SSE `character_activity_changed`:
     ```typescript
     {
       character_id: number,
       activity_status: 'idle',
       has_connection: false
     }
     ```

#### 6.4.6 `POST /api/chat/[location_id]/writing-status`

**Request Body**:
```typescript
{
  is_writing: boolean
}
```

**Response**:
```typescript
{
  success: true
}
```

**Flusso**:
1. Autenticazione
2. Update `character_presence.is_writing` e `last_activity_at`
3. **Solo per MASTER/ADMIN presenti**: broadcast SSE `character_writing`

#### 6.4.7 `GET /api/chat/[location_id]/export/html`

**Query Params**:
- `start_time` (ISO date string)
- `end_time` (optional, default: NOW)

**Response**: HTML file

**Flusso**:
1. Autenticazione
2. Query tutti i messaggi nel range (no pagination)
3. Genera HTML standalone con:
   - CSS inline (stili dei messaggi)
   - Header con info location
   - Lista messaggi formattati (include dadi, tag, ecc.)
4. Return HTML con header `Content-Disposition: attachment; filename="chat_[name]_[timestamp].html"`

#### 6.4.8 `GET /api/chat/[location_id]/export/pdf` (Opzionale)

Come sopra ma genera PDF invece di HTML.

#### 6.4.9 `DELETE /api/chat/[location_id]/presence/[character_id]`

Logout esplicito da una chat room (rimozione immediata della presenza).

**Path Params**:
- `location_id`: ID della location
- `character_id`: ID del personaggio che fa logout

**Response**:
```typescript
{
  success: true
}
```

**Flusso**:
1. Autenticazione
2. Verifica che il personaggio loggato corrisponda a `character_id` (o sia MASTER/ADMIN)
3. DELETE record da `character_presence` (rimozione immediata)
4. Rimuovi da `presenceStore` (in-memory)
5. Chiudi connessione SSE se attiva (via `sseStore`)
6. Broadcast `character_activity_changed`:
   ```typescript
   {
     character_id: number,
     activity_status: 'offline',
     has_connection: false
   }
   ```

**Errori**:
- `403`: personaggio non autorizzato
- `404`: presenza non trovata
- `500`: errore server

**Nota**: Questo endpoint viene chiamato al logout esplicito (pulsante "Esci dalla Chat") o quando l'utente fa logout completo dall'applicazione.

### 6.5 SSE Broadcasting

#### 6.5.1 In-Memory Store

File: `src/lib/server/chat/sse_store.ts`

```typescript
interface SSEConnection {
  location_id: number;
  character_id: number;
  response: Response; // SvelteKit Response object per stream
  last_activity_at: Date;
}

class SSEStore {
  private connections: Map<string, SSEConnection> = new Map();

  /**
   * Registers a new SSE connection
   */
  register(location_id: number, character_id: number, response: Response): string;

  /**
   * Unregisters an SSE connection
   */
  unregister(connection_id: string): void;

  /**
   * Broadcasts event to all connections in a location
   */
  broadcastToLocation(location_id: number, event: SSEEvent, filter?: (conn: SSEConnection) => boolean): void;

  /**
   * Broadcasts event to specific characters
   */
  broadcastToCharacters(character_ids: number[], event: SSEEvent): void;

  /**
   * Updates last activity for connection
   */
  updateActivity(connection_id: string): void;

  /**
   * Closes inactive connections
   */
  closeInactive(inactivity_hours: number): void;
}

export const sseStore = new SSEStore();
```

#### 6.5.2 Background Jobs

File: `src/lib/server/chat/background_jobs.ts`

```typescript
/**
 * Cleanup job: aggiorna stati attività e rimuove vecchi record presence
 * Run every 5 minutes
 */
export const startCleanupJob = () => {
  setInterval(async () => {
    const config = getChatConfig();

    // 1. Trova personaggi che sono passati da online → idle (30 min inattività)
    const idle_characters = await character_presence_repository.findInactiveFor(
      config.idle_minutes
    );
    for (const char of idle_characters) {
      // Broadcast solo se ha ancora connessione SSE attiva
      const has_connection = sseStore.hasConnection(char.character_id, char.location_id);
      if (has_connection) {
        sseStore.broadcastToLocation(char.location_id, {
          type: 'character_activity_changed',
          data: {
            character_id: char.character_id,
            activity_status: 'idle',
            has_connection: true
          }
        });
      }
    }

    // 2. Trova personaggi che sono passati da idle → offline (60 min inattività)
    const offline_characters = await character_presence_repository.findInactiveFor(
      config.connection_inactivity_minutes
    );
    for (const char of offline_characters) {
      sseStore.broadcastToLocation(char.location_id, {
        type: 'character_activity_changed',
        data: {
          character_id: char.character_id,
          activity_status: 'offline',
          has_connection: false
        }
      });
    }

    // 3. Rimuovi vecchi record (12 ore)
    const removed = await character_presence_repository.removeInactive(
      config.presence_removal_hours * 60 // converti ore in minuti
    );

    // NON inviare eventi per record rimossi (già offline da tempo)

  }, 5 * 60 * 1000); // 5 minutes
};
```

### 6.6 Permessi e Sicurezza

**Regole di Accesso**:

| Azione | PLAYER | MASTER/ADMIN |
|--------|--------|--------------|
| Inviare messaggi | Solo in location pubbliche o dove presente | Tutte le location |
| Vedere whisper | Solo se mittente o destinatario | Sempre |
| Cancellare messaggi | No | Sì (soft delete) |
| Annullare dadi | No | Sì |
| Vedere `is_writing` di altri | No | Sì |
| Vedere status attività dettagliato | No (solo online/offline) | Sì (verde/giallo/rosso) |
| Usare abilità non possedute | No | Sì (solo in `master_note`) |
| Usare oggetti non posseduti | No | Sì (solo in `master_note`) |

**Validazione Lato Server**:
- SEMPRE validare possesso abilità/oggetti lato server (anche se validato lato client)
- SEMPRE verificare permessi per azioni sensibili (delete, cancel dice)
- Rate limiting su POST messages (es. max 10 al minuto per PLAYER, illimitato per MASTER)

---

## 7. Flussi di Lavoro

### 7.1 Diagramma: Invio Messaggio Pubblico con Abilità e Oggetto

```
[PLAYER Client]
    |
    | 1. Digita messaggio: "Uso {Pozione} e [Forza Sovrumana]"
    v
[Validation Real-time]
    | - Controlla {Pozione} nell'inventario
    | - Controlla [Forza Sovrumana] nelle abilità possedute
    | - Aggiunge automaticamente tiro di dado per [Forza Sovrumana]
    | - Toast: "Oggetto Pozione verrà consumato"
    v
[Form Submit]
    |
    | 2. POST /api/chat/[location_id]/messages
    v
[Backend Validation]
    | - Re-valida abilità e oggetto
    | - Controlla quantità Pozione >= 1
    v
[Item Consumption]
    | - Decrementa character_items.quantity per Pozione
    v
[Dice Roll Calculation]
    | - Calcola modificatore da Forza Sovrumana (livello personaggio)
    | - Tira dado (es. 1d20)
    | - Somma modificatore + extra_modifier
    v
[Database Insert (Transaction)]
    | - INSERT chat_messages
    | - INSERT dice_rolls (con ability_id)
    | - INSERT item_usages
    v
[SSE Broadcast]
    | - Invia evento "new_message" a tutti i presenti nella location
    v
[Clients Update]
    | - Appendono messaggio alla lista
    | - Auto-scroll in basso
```

### 7.2 Diagramma: Whisper tra PLAYER e MASTER

```
[PLAYER Client A]
    |
    | 1. Attiva sezione whisper
    | 2. Seleziona destinatario: "master"
    | 3. Scrive messaggio: "Ho un dubbio sul mio background"
    v
[Form Submit]
    |
    | 4. POST /api/chat/[location_id]/messages
    |    { message_type: 'whisper', is_master_group_whisper: true }
    v
[Backend]
    | - Valida messaggio
    | - Salva chat_message
    | - Salva whisper_recipients con is_master_group: true
    v
[SSE Broadcast Filtered]
    | - Invia "new_message" solo a:
    |   - PLAYER A (mittente)
    |   - Tutti i MASTER/ADMIN presenti nella location
    v
[MASTER Client B]
    | - Riceve messaggio whisper
    | - Mostra con stile whisper
    | - Pulsante "Rispondi"
    |
    | 5. Clicca "Rispondi"
    v
[Form Pre-fill]
    | - Sezione whisper attivata
    | - Destinatario: PLAYER A
    v
[MASTER scrive risposta e invia]
    |
    | 6. POST /api/chat/[location_id]/messages
    |    { message_type: 'whisper', recipients: [PLAYER_A_ID] }
    v
[Backend]
    | - Salva messaggio + whisper_recipients
    v
[SSE Broadcast Filtered]
    | - Invia "new_message" solo a:
    |   - MASTER B (mittente)
    |   - PLAYER A (destinatario)
    |   - Altri MASTER/ADMIN presenti
    v
[PLAYER Client A]
    | - Riceve risposta whisper
    | - Notifica browser (se tab non attiva)
```

### 7.3 Diagramma: Gestione Presenza e Inattività

```
[PLAYER entra in chat room]
    |
    | 1. GET /api/chat/[location_id]/stream
    v
[Backend SSE Endpoint]
    | - Crea connessione SSE
    | - UPSERT character_presence (entered_at, last_activity_at = NOW)
    | - Broadcast "character_joined" agli altri
    v
[PLAYER digita messaggio]
    |
    | 2. (Ogni 3 secondi durante digitazione)
    |    POST /api/chat/[location_id]/writing-status { is_writing: true }
    v
[Backend]
    | - UPDATE presenceStore (is_writing = true, last_activity_at = NOW)
    | - Broadcast "character_writing" ai MASTER/ADMIN presenti
    v
[PLAYER invia messaggio]
    |
    | 3. POST /api/chat/[location_id]/messages
    v
[Backend]
    | - Salva messaggio
    | - UPDATE character_presence (last_activity_at = NOW)
    | - Broadcast "new_message"
    v
[PLAYER rimane inattivo per 30 minuti, ma ancora connesso]
    |
    | (Background job ogni 5 min)
    v
[Backend Job]
    | - Trova character_presence con last_activity_at > 30 min
    | - Broadcast "character_activity_changed" { status: 'idle', has_connection: true }
    v
[MASTER Client vede pallino giallo]
[PLAYER Client vede ancora pallino verde]
    |
    | (PLAYER chiude tab / naviga via)
    v
[SSE Connection Closed]
    | - Rimuove da sseStore e presenceStore
    | - is_writing diventa false subito
    | - Broadcast "character_activity_changed" { status: 'idle', has_connection: false }
    v
[MASTER Client vede pallino giallo (disconnesso)]
[PLAYER Client vede ancora pallino verde]
    |
    | (Passa 60 minuti totali dall'ultima attività)
    v
[Backend Job]
    | - Trova character_presence con last_activity_at > 60 min
    | - Broadcast "character_activity_changed" { status: 'offline', has_connection: false }
    v
[MASTER Client vede pallino rosso]
[PLAYER Client vede pallino rosso]
    |
    | (Passa 12 ore dall'ultima attività)
    v
[Backend Job]
    | - Rimuove record da character_presence
    | - NON invia eventi (già offline)
    v
[Clients rimuovono personaggio dalla lista presenti]

--- LOGOUT ESPLICITO ---

[PLAYER clicca "Esci dalla Chat"]
    |
    | DELETE /api/chat/[location_id]/presence/[character_id]
    v
[Backend]
    | - DELETE record da character_presence
    | - Rimuove da presenceStore e chiude SSE
    | - Broadcast "character_activity_changed" { status: 'offline' }
    v
[TUTTI i client vedono pallino rosso]
[Personaggio sparisce dalla lista immediatamente]
```

### 7.4 Diagramma: Master Annulla Tiro di Dado

```
[PLAYER invia messaggio con tiro di dado]
    |
    | - Tiro: 1d20 + Forza (INT) = 18
    v
[MASTER vede risultato eccessivo]
    |
    | 1. Clicca "Annulla tiro" sul dice_roll
    v
[MASTER Client]
    |
    | 2. PATCH /api/chat/[location_id]/dice-rolls/[id]/cancel
    v
[Backend]
    | - Verifica permessi (solo MASTER/ADMIN)
    | - UPDATE dice_rolls SET status = 'canceled'
    v
[SSE Broadcast]
    | - Invia "dice_roll_canceled" a tutti i presenti
    v
[Clients Update]
    | - Trovano dice_roll nel messaggio
    | - Applicano stile "barrato"
```

---

## 8. Piano di Implementazione

### 8.1 Fase 1: Database e Backend Base (Milestone 1)

**Obiettivo**: Schema DB completo, repositories, mappers

**Setup Database** (prerequisito, non TDD):
1. Aggiungere tabelle al file `src/lib/database/schema.ts`:
   - `locations`
   - `chat_messages`
   - `dice_rolls`
   - `item_usages`
   - `location_master_notes`
   - `character_presence`
   - `whisper_recipients`
   - Relations Drizzle

2. Generare e applicare migrations:
   ```bash
   npm run db:generate
   npm run db:migrate
   ```

3. Seed per `locations` e `locations_groups` in ./data/insert_locations.sql

4. Verificare migrations con `npm run db:studio`

**RED - Test (da scrivere per primi)**:
- Test per `location-repository.ts`:
  - `findAll()` ritorna tutte le location
  - `findById()` ritorna location specifica
  - `findByCharacterId()` ritorna location dove il personaggio è presente
- Test per `chat-message-repository.ts`:
  - `create()` inserisce messaggio e ritorna con ID
  - `findByLocationId()` ritorna messaggi paginati
  - `findByLocationIdWithFilters()` filtra per tipo, character, range temporale
  - `softDelete()` marca messaggio come cancellato
- Test per `dice-roll-repository.ts`:
  - `create()` inserisce tiro dado
  - `findByMessageId()` ritorna tiri associati al messaggio
  - `cancel()` marca tiro come cancellato
- Test per `character-presence-repository.ts`:
  - `upsert()` crea o aggiorna presenza personaggio
  - `findByLocationId()` ritorna personaggi presenti in location
  - `updateActivity()` aggiorna timestamp last_activity
  - `removeInactive()` rimuove presenze inattive oltre threshold
- Test per `location-master-note-repository.ts`:
  - `upsert()` crea o aggiorna nota master
  - `findByLocationId()` ritorna nota per location

**GREEN - Implementazione**:
1. Creare mappers in `src/lib/database/mappers/`:
   - `chat-message-mapper.ts`
   - `dice-roll-mapper.ts`
   - `character-presence-mapper.ts`
   - `location-master-note-mapper.ts`

2. Creare repositories in `src/lib/database/repositories/`:
   - `location-repository.ts`
   - `chat-message-repository.ts`
   - `dice-roll-repository.ts`
   - `character-presence-repository.ts`
   - `location-master-note-repository.ts`
   - Implementare ogni metodo fino a far passare i test

3. Aggiungere variabili d'ambiente e config:
   - `.env` con tutte le variabili `CHAT_*`
   - `src/lib/config/chat.ts`

**REFACTOR - Ottimizzazione**:
- Verificare che le query siano compatibili MariaDB (no LATERAL JOIN)
- Aggiungere indici DB per performance (location_id, character_id, created_at)
- Estrarre query complesse in metodi helper privati nei repository
- Validare che tutti i mapper gestiscano correttamente valori NULL

---

### 8.2 Fase 2: Validazione e Business Logic (Milestone 2)

**Obiettivo**: Logica di validazione, calcolo dadi, consumo oggetti

**RED - Test (da scrivere per primi)**:
- Test per `message_validator.ts`:
  - `parseSpecialStrings()` identifica correttamente `«...»`, `[...]`, `{...}`, `@...@`, `<...>`
  - Parsing corretto con nidificazione (es. `«dialogo con [oggetto]»`)
  - Errore su troppi livelli di nidificazione (max 2)
  - Errore su numero stringhe speciali oltre limite (CHAT_MAX_SPECIAL_STRINGS)
  - `validateAbilities()` verifica che personaggio possieda abilità
  - `validateItems()` verifica che personaggio possieda oggetti con quantità sufficiente
  - Rate limiting: errore se troppe stringhe speciali in poco tempo
- Test per `dice_roll_calculator.ts`:
  - `calculateDiceRoll()` genera risultato tra 1 e 100
  - Calcolo corretto modificatori da ability + livello personaggio
  - Calcolo modificatori da skills (tramite ability_skills_modified)
  - `determineOutcome()` ritorna criticalSuccess/success/failure/criticalFailure
  - Soglie corrette: 1-5 critical failure, 6-40 failure, 41-90 success, 91-100 critical success
- Test per `item_consumption_manager.ts`:
  - `checkItemAvailability()` verifica quantità disponibile
  - `consumeItem()` decrementa quantity correttamente
  - `consumeItem()` ritorna errore se quantità insufficiente
  - `consumeItem()` usa transazione DB (rollback su errore)
  - Non consuma oggetti se personaggio è MASTER/ADMIN

**GREEN - Implementazione**:
1. Creare `src/lib/server/chat/message_validator.ts`:
   - Implementare regex per parsing stringhe speciali
   - Implementare validazione contro DB (query abilities/items)
   - Implementare rate limiting (in-memory store con timestamp)

2. Creare `src/lib/server/chat/dice_roll_calculator.ts`:
   - Implementare random number generation (crypto.randomInt o Math.random)
   - Fetch abilità + livello personaggio
   - Calcolo modificatori (basati su ability_skills_modified)
   - Determinazione outcome basata su soglie

3. Creare `src/lib/server/chat/item_consumption_manager.ts`:
   - Check availability (query character_items)
   - Decremento quantity (UPDATE character_items in transaction)
   - Gestione errori con rollback

**REFACTOR - Ottimizzazione**:
- Caching per validazione abilità/oggetti posseduti (TTL 60s per ridurre query DB)
- Estrarre regex in costanti per riutilizzo
- Validare che rate limiting sia thread-safe (usare Map con cleanup periodico)
- Considerare uso di crypto.randomInt invece di Math.random per maggiore sicurezza
- Aggiungere logging dettagliato per debug calcolo dadi

---

### 8.3 Fase 3: API Endpoints Base (Milestone 3)

**Obiettivo**: Endpoint REST per CRUD messaggi (senza SSE ancora)

**RED - Test (da scrivere per primi)**:
- Integration test per `POST /api/chat/[location_id]/messages`:
  - Messaggio pubblico semplice ritorna status 200 e messaggio salvato
  - Messaggio con abilità `{Fire Ball}` crea automaticamente dice_roll associato
  - Messaggio con oggetto `[Potion]` decrementa quantity in character_items
  - Whisper con `@Character1@ @Character2@` salva whisper_recipients correttamente
  - Master note `<nota privata>` è visibile solo a MASTER/ADMIN
  - Errore 400 se oggetto non posseduto
  - Errore 400 se abilità non posseduta
  - Errore 400 se quantità oggetto insufficiente
  - Errore 429 se rate limit superato
  - Errore 403 se PLAYER prova a inviare master note
- Integration test per `GET /api/chat/[location_id]/messages`:
  - Ritorna messaggi paginati (limit + offset)
  - Filtro per tipo messaggio (PUBLIC/WHISPER/MASTER_NOTE)
  - Filtro per character_id
  - Filtro per range temporale (start_date, end_date)
  - PLAYER vede solo whisper dove è mittente o destinatario
  - MASTER/ADMIN vedono tutti i whisper
  - PLAYER non vede master notes
  - Messaggi soft-deleted non appaiono nei risultati
- Integration test per `DELETE /api/chat/[location_id]/messages/[message_id]`:
  - MASTER/ADMIN possono soft-delete qualsiasi messaggio
  - PLAYER non può deletare messaggi (403)
  - Soft delete marca is_deleted=true, non rimuove record
- Integration test per `PATCH /api/chat/[location_id]/dice-rolls/[dice_roll_id]/cancel`:
  - MASTER/ADMIN possono cancellare tiro dado
  - PLAYER non può cancellare tiri (403)
  - Marca dice_roll come canceled

**GREEN - Implementazione**:
1. Creare route handlers in `src/routes/api/chat/[location_id]/`:
   - `messages/+server.ts` (GET, POST)
   - `messages/[message_id]/+server.ts` (DELETE)
   - `dice-rolls/[dice_roll_id]/cancel/+server.ts` (PATCH)

2. Implementare flusso completo POST messages:
   - Validazione input (lunghezza, stringhe speciali)
   - Parsing stringhe speciali (validator)
   - Consumo oggetti (se PLAYER, via item_consumption_manager)
   - Calcolo dadi (per abilità, via dice_roll_calculator)
   - Auto-add dadi per abilità nel testo
   - Salvataggio in transazione (messaggio + dadi + item_usages + whisper_recipients)

3. Implementare GET messages paginato:
   - Query repository con filters (tipo, character, date range)
   - Filtro visibilità whisper (check ruolo e destinatari)
   - Return JSON con metadata paginazione

4. Implementare permessi:
   - Middleware per check ruolo (MASTER/ADMIN per delete/cancel)
   - Check ownership per whisper

**REFACTOR - Ottimizzazione**:
- Estrarre logica permessi in helper `checkPermission(user, action)`
- Estrarre filtri GET in DTO/validation schema (zod)
- Validare che transazione POST rollback correttamente su errori
- Aggiungere logging per operazioni critiche (delete, cancel)
- Considerare split di POST in sotto-funzioni per testabilità

---

### 8.4 Fase 4: SSE e Real-time (Milestone 4)

**Obiettivo**: Server-Sent Events per updates real-time

**RED - Test (da scrivere per primi)**:
- Test per `sse_store.ts`:
  - `addConnection()` registra nuova connessione SSE
  - `removeConnection()` rimuove connessione
  - `broadcast()` invia evento a tutte le connessioni della location
  - `broadcastToCharacters()` invia solo a character_ids specificati
  - Connessioni di location diverse non ricevono eventi
- Integration test per `GET /api/chat/[location_id]/stream`:
  - Connessione SSE ritorna header `Content-Type: text/event-stream`
  - Riceve evento keep-alive ogni 30s
  - Upsert character_presence al connect
  - Disconnessione pulisce correttamente la connessione
- Integration test per `POST /api/chat/[location_id]/writing-status`:
  - Broadcast evento `character_writing` a MASTER della location
  - Non broadcast a PLAYER
  - Aggiorna last_activity in character_presence
- Integration test broadcast eventi:
  - POST message → tutti connessi ricevono `new_message`
  - POST whisper → solo mittente e destinatari ricevono `new_message`
  - DELETE message → tutti connessi ricevono `message_deleted`
  - PATCH cancel dice → tutti connessi ricevono `dice_roll_canceled`
- Test per `background_jobs.ts`:
  - `cleanupInactivePresences()` rimuove presence oltre CHAT_PRESENCE_TIMEOUT
  - Broadcast `character_left` quando presenza rimossa
  - Cleanup eseguito periodicamente (ogni 60s)

**GREEN - Implementazione**:
1. Creare `src/lib/server/chat/sse_store.ts`:
   - In-memory Map per connessioni SSE (key: connection_id, value: { location_id, character_id, writer })
   - Metodi broadcast (a tutti, a location, a character_ids specifici)
   - Gestione keep-alive

2. Creare endpoint SSE:
   - `src/routes/api/chat/[location_id]/stream/+server.ts`
   - Gestione connessione (keep-alive ogni 30s)
   - Upsert character_presence all'inizio
   - Cleanup connection on disconnect

3. Creare endpoint writing status:
   - `src/routes/api/chat/[location_id]/writing-status/+server.ts`
   - Broadcast solo a MASTER
   - Update last_activity

4. Integrare broadcast negli endpoint esistenti:
   - POST messages → broadcast `new_message` (filtrato per whisper)
   - DELETE messages → broadcast `message_deleted`
   - PATCH cancel dice → broadcast `dice_roll_canceled`

5. Creare background job per cleanup:
   - `src/lib/server/chat/background_jobs.ts`
   - Interval ogni 60s per cleanup presenze inattive
   - Broadcast `character_left` per presenze rimosse

**REFACTOR - Ottimizzazione**:
- Validare che SSE store sia thread-safe (considerare lock su Map)
- Aggiungere graceful shutdown per chiudere tutte le connessioni
- Logging dettagliato per debug connessioni (connect/disconnect)
- Considerare persistenza connessioni su Redis per scaling orizzontale
- Ottimizzare broadcast filtrato per whisper (evitare iterazione completa)

---

### 8.5 Fase 5: Frontend Base (Milestone 5)

**Obiettivo**: Componenti Svelte base (senza real-time ancora)

**RED - Test (da scrivere per primi)**:
- Test per `parsed_message.svelte`:
  - Testo normale renderizza come semplice paragrafo
  - Dialogo `«...»` renderizza con classe CSS `.dialogue`
  - Oggetto `[...]` renderizza con badge e classe `.item`
  - Abilità `{...}` renderizza con badge e classe `.ability`
  - Menzione `@...@` renderizza link al personaggio
  - Master note `<...>` renderizza con classe `.master-note`
- Test per `dice_roll_display.svelte`:
  - Mostra risultato, modificatori, outcome correttamente
  - Critical success ha classe `.critical-success`
  - Critical failure ha classe `.critical-failure`
  - Mostra pulsante "Annulla" solo per MASTER/ADMIN
  - Tiro cancellato mostra stile barrato
- Test per `chat_message.svelte`:
  - Messaggio PUBLIC renderizza con sfondo bianco
  - Whisper renderizza con sfondo giallo e badge "Whisper"
  - Master note renderizza con sfondo rosso e badge "Nota Master"
  - Timestamp formattato correttamente
  - Avatar personaggio renderizzato
  - Soft-deleted mostra testo "Messaggio eliminato"
- Test per `message_form.svelte`:
  - Submit invia POST a `/api/chat/[location_id]/messages`
  - Textarea ha limite caratteri (CHAT_MAX_MESSAGE_LENGTH)
  - Pulsanti toolbar inseriscono stringhe speciali
  - Form disabilitato durante submit (loading state)
- Test per `chat_messages_list.svelte`:
  - Renderizza lista messaggi ordinata per created_at
  - Scroll infinito carica pagina successiva quando scroll raggiunge top
  - Loading indicator durante fetch
  - Mostra placeholder se nessun messaggio
- Test per `chat_room.svelte`:
  - Layout mode "standard" mostra form e lista affiancati
  - Layout mode "enlarged" mostra form più grande
  - Cambio location svuota lista messaggi

**GREEN - Implementazione**:
1. Creare tipi TypeScript:
   - `src/lib/types/chat.ts` (completo come da sezione 3)

2. Creare componenti base in `src/lib/components/chat/`:
   - `parsed_message.svelte` (con regex per formattazione stringhe speciali)
   - `dice_roll_display.svelte`
   - `chat_message.svelte` (con conditional rendering per tipo)

3. Creare form invio:
   - `message_form.svelte` (gestione submit, loading state)
   - `message_form_action_tab.svelte` (tab per azioni/abilità)
   - `message_form_dice_tab.svelte` (tab per dadi manuali)
   - `message_toolbar.svelte` (pulsanti inserimento stringhe speciali)

4. Creare layout:
   - `chat_messages_list.svelte` (con scroll infinito via IntersectionObserver)
   - `chat_room_sidebar.svelte` (lista personaggi presenti)
   - `chat_room.svelte` (container principale con layout modes)

5. Creare pagina:
   - `src/routes/luoghi/[location_id]/+page.svelte`
   - `src/routes/luoghi/[location_id]/+page.server.ts` (load iniziale)

**REFACTOR - Ottimizzazione**:
- Estrarre classi CSS in file dedicato `chat.css`
- Validare accessibilità (ARIA labels, keyboard navigation)
- Estrarre logica formatting in util `formatChatMessage()`
- Ottimizzare re-rendering con `$derived` per computed values
- Aggiungere transizioni Svelte per messaggi nuovi

---

### 8.6 Fase 6: Validazione Real-time Frontend (Milestone 6)

**Obiettivo**: Parsing e validazione stringhe speciali durante digitazione

**RED - Test (da scrivere per primi)**:
- Test per `special_string_validator.svelte.ts`:
  - `parseMessage()` identifica tutte le stringhe speciali nel testo
  - Debounce di 300ms durante digitazione (non valida ad ogni keystroke)
  - `validateAbilities()` chiama API per verificare possesso abilità
  - `validateItems()` chiama API per verificare possesso oggetti
  - Ritorna errori per abilità/oggetti non posseduti
  - Ritorna errore se numero stringhe speciali > CHAT_MAX_SPECIAL_STRINGS
  - Cache risultati validazione per 60s (ridurre chiamate API)
- Test per integrazione in `message_form.svelte`:
  - Stringhe invalide evidenziate in rosso nella textarea
  - Submit disabilitato se ci sono errori di validazione
  - Toast mostra "Oggetto [X] sarà consumato" quando oggetto valido
  - Toast mostra "Dado automatico per abilità {Y}" quando abilità valida
  - Counter mostra numero caratteri rimanenti
  - Counter mostra numero stringhe speciali utilizzate
- Test per autocomplete:
  - Digitando `[` apre dropdown con oggetti posseduti
  - Digitando `{` apre dropdown con abilità possedute
  - Digitando `@` apre dropdown con personaggi nella location
  - Selezione da dropdown inserisce stringa completa
  - ESC chiude dropdown
  - Arrow keys navigano dropdown
- Test per toolbar shortcuts:
  - Click pulsante "Dialogo" inserisce `«»` e posiziona cursor al centro
  - Click pulsante "Oggetto" apre dropdown oggetti
  - Click pulsante "Abilità" apre dropdown abilità
  - Click pulsante "Menzione" apre dropdown personaggi

**GREEN - Implementazione**:
1. Creare singleton validator:
   - `src/lib/components/chat/special_string_validator.svelte.ts`
   - Parsing real-time con debounce (300ms)
   - Validazione contro API (fetch abilità/oggetti posseduti)
   - Cache con TTL 60s

2. Integrare nel form:
   - Highlight stringhe invalide con CSS
   - Disabilitare submit button se errori
   - Toast notifications per azioni collaterali
   - Counter caratteri e stringhe speciali

3. Implementare autocomplete:
   - Componente `autocomplete_dropdown.svelte`
   - Trigger su caratteri speciali (`[`, `{`, `@`)
   - Fetch dati da API
   - Keyboard navigation (arrow keys, ESC, ENTER)

4. Implementare pulsantiera shortcut:
   - `message_toolbar.svelte` con pulsanti
   - Inserimento stringhe speciali alla posizione cursor
   - Focus textarea dopo inserimento

**REFACTOR - Ottimizzazione**:
- Validare che debounce non causi race condition (cancellare richieste precedenti)
- Estrarre logica autocomplete in composable riusabile
- Ottimizzare highlight con virtual DOM (evitare re-render completo textarea)
- Considerare Web Worker per parsing complesso
- Aggiungere loading indicator durante validazione API

---

### 8.7 Fase 7: SSE Frontend e Real-time Updates (Milestone 7)

**Obiettivo**: Connessione SSE client-side, updates real-time

**RED - Test (da scrivere per primi)**:
- Test per `chat_sse_manager.svelte.ts`:
  - `connect()` apre connessione EventSource
  - `disconnect()` chiude connessione correttamente
  - `onMessage()` callback invocato quando riceve evento `new_message`
  - `onMessageDeleted()` callback invocato per evento `message_deleted`
  - `onDiceRollCanceled()` callback invocato per evento `dice_roll_canceled`
  - `onCharacterJoined()` callback invocato per evento `character_joined`
  - `onCharacterLeft()` callback invocato per evento `character_left`
  - Reconnect automatico dopo errore (exponential backoff: 1s, 2s, 4s)
  - Heartbeat detection: reconnect se no eventi per 60s
- Integration test per `chat_room.svelte` con SSE:
  - All'mount: apre connessione SSE
  - All'unmount: chiude connessione SSE
  - Evento `new_message`: messaggio appare in lista
  - Evento `message_deleted`: messaggio scompare o mostra "Eliminato"
  - Evento `dice_roll_canceled`: tiro dado mostrato barrato
  - Evento `character_joined`: personaggio appare in sidebar
  - Evento `character_left`: personaggio scompare da sidebar
  - Evento `character_writing`: icona matita appare accanto al personaggio (solo MASTER)
  - Auto-scroll: nuovi messaggi causano scroll verso bottom (se già in fondo)
- Test per writing status:
  - Durante digitazione: POST `/writing-status` ogni 3s (debounce)
  - Dopo stop digitazione: POST con `is_writing: false`
  - Non invia se textarea vuota

**GREEN - Implementazione**:
1. Creare SSE manager:
   - `src/lib/components/chat/chat_sse_manager.svelte.ts`
   - Connect via EventSource
   - Event handlers per tutti i tipi di evento
   - Reconnect logic con exponential backoff
   - Heartbeat detection

2. Integrare in `chat_room.svelte`:
   - Connessione SSE in onMount
   - Disconnect in onDestroy
   - Handler `new_message`: append a lista messaggi
   - Handler `message_deleted`: rimuovi o nascondi messaggio
   - Handler `dice_roll_canceled`: aggiorna stato tiro
   - Handler `character_joined/left`: aggiorna sidebar
   - Handler `character_writing`: mostra icona matita (conditional per MASTER)
   - Auto-scroll logic (scroll to bottom se già in fondo)

3. Implementare writing status:
   - Debounce su input textarea (3s)
   - POST `/writing-status` con is_writing: true
   - POST con is_writing: false dopo stop

4. Auto-scroll:
   - Detect se scroll è già in fondo
   - Scroll automatico solo se era già in fondo
   - Smooth scroll behavior

**REFACTOR - Ottimizzazione**:
- Validare che reconnect non crei connessioni duplicate
- Estrarre logica auto-scroll in composable riusabile
- Aggiungere visual feedback durante reconnect (banner "Riconnessione...")
- Ottimizzare handler eventi con batch updates (debounce 100ms)
- Logging dettagliato per debug SSE (connect/disconnect/eventi)

---

### 8.8 Fase 8: Notifiche e UX Avanzata (Milestone 8)

**Obiettivo**: Notifiche browser, badge, retry automatico

**RED - Test (da scrivere per primi)**:
- Test per notifiche browser:
  - `requestNotificationPermission()` chiede permessi all'ingresso
  - Nuovo messaggio in chat room non attiva genera notifica browser
  - Notifica mostra nome personaggio e preview testo (max 50 caratteri)
  - Click notifica porta focus su tab/window
  - Nessuna notifica se chat room è attiva
  - Nessuna notifica se utente ha negato permessi
- Test per badge contatori:
  - Badge su navbar mostra numero totale messaggi non letti
  - Badge su location list mostra contatore per location
  - Contatore si azzera quando apri la chat room
  - Contatore incrementa quando arriva nuovo messaggio SSE
- Test per retry automatico:
  - Fallimento POST messaggio → retry automatico dopo 1s
  - Secondo fallimento → retry dopo 2s
  - Terzo fallimento → retry dopo 4s
  - Dopo 3 fallimenti → mostra alert "Impossibile inviare messaggio"
  - Loading spinner visibile durante retry
  - Successo dopo retry → rimuove spinner e invia
- Test per gestione errori:
  - Errore validazione 400 → toast con messaggio errore
  - Errore validazione → messaggio rimane in textarea per correzione
  - Errore 403 permission → toast "Non hai i permessi"
  - Errore 429 rate limit → toast "Troppi messaggi, attendi"
  - Errore 500 server → toast "Errore server, riprova"

**GREEN - Implementazione**:
1. Implementare notifiche browser:
   - `notification_manager.svelte.ts` con logica notifiche
   - Request permission in onMount di chat_room
   - Trigger notifica su evento SSE `new_message` se chat non attiva
   - Click handler per focus window

2. Implementare badge/contatori:
   - `unread_messages_store.svelte.ts` con stato contatori
   - Incremento su evento SSE `new_message`
   - Reset quando apri chat room
   - Badge component in navbar e location list

3. Implementare retry automatico:
   - Wrapper fetch con retry logic (exponential backoff)
   - Loading state durante retry
   - Alert dopo 3 fallimenti
   - Cancellazione retry se utente annulla

4. Implementare gestione errori avanzata:
   - Error handler centralizzato per API calls
   - Toast notifications per ogni tipo errore
   - Persistenza messaggio in textarea su errore
   - Logging errori per debug

**REFACTOR - Ottimizzazione**:
- Estrarre retry logic in util riusabile `fetchWithRetry()`
- Validare che notifiche browser rispettino privacy (no preview per whisper/master note)
- Aggiungere debounce su incremento badge (evitare troppi re-render)
- Considerare service worker per notifiche offline
- Ottimizzare contatori con local storage per persistenza tra sessioni

---

### 8.9 Fase 9: Esportazione Chat (Milestone 9)

**Obiettivo**: Export HTML e PDF

**RED - Test (da scrivere per primi)**:
- Test per `GET /api/chat/[location_id]/export/html`:
  - Query parametri: `start_date`, `end_date` opzionali
  - Ritorna HTML standalone con CSS inline
  - HTML include tutti i messaggi nel range temporale
  - Messaggi formattati con stringhe speciali (dialoghi, abilità, oggetti)
  - Tiri dado inclusi con risultati
  - Whisper marcati visivamente (sfondo giallo)
  - Master notes marcati visualmente (sfondo rosso)
  - Soft-deleted messages non inclusi
  - Header `Content-Type: text/html`
  - Header `Content-Disposition: attachment; filename="chat_[location]_[date].html"`
- Test per `GET /api/chat/[location_id]/export/pdf` (opzionale):
  - Stessi dati dell'HTML ma in formato PDF
  - Header `Content-Type: application/pdf`
  - PDF ha paginazione corretta
  - Immagini/avatar renderizzati
- Test per UI export:
  - Modal apre con click su pulsante "Esporta"
  - Date picker per start_date e end_date
  - Default: start_date = 1 settimana fa, end_date = oggi
  - Click "Scarica HTML" → download file
  - Click "Scarica PDF" → download file (se implementato)
  - Loading indicator durante generazione

**GREEN - Implementazione**:
1. Creare endpoint export HTML:
   - `src/routes/api/chat/[location_id]/export/html/+server.ts`
   - Query messaggi con filtro temporale
   - Template HTML con CSS inline (Bootstrap-like styles)
   - Formattazione stringhe speciali con colori
   - Include tiri dado con risultati

2. (Opzionale) Creare endpoint export PDF:
   - `src/routes/api/chat/[location_id]/export/pdf/+server.ts`
   - Usare libreria (puppeteer per HTML→PDF o pdfkit)
   - Generare PDF da template HTML

3. Creare UI per export:
   - Componente `export_modal.svelte`
   - Date range picker
   - Pulsanti download HTML/PDF
   - Loading state durante generazione

**REFACTOR - Ottimizzazione**:
- Estrarre template HTML in file separato per manutenibilità
- Validare che export non includa dati sensibili non autorizzati (whisper non destinati)
- Aggiungere limite massimo range temporale (es. 1 anno)
- Ottimizzare query per export grandi (streaming invece di caricamento completo)
- Aggiungere watermark con data export e utente che ha esportato

---

### 8.10 Fase 10: Layout Responsive e Mobile (Milestone 10)

**Obiettivo**: Layout responsive, mobile-friendly

**RED - Test (da scrivere per primi)**:
- Test per layout modes desktop:
  - Layout "compacted": form e lista affiancati 50/50
    - già sviluppato
  - Layout "enlarged": form 50%, lista 50%
    - già sviluppato
  - Layout "side-by-side-left": form a sinistra, sidebar a destra
  - Layout "side-by-side-right": form a destra, sidebar a sinistra
  - Switcher layout salva preferenza nei settings
    - già sviluppato
- Test per layout mobile:
  - Media query < 768px: layout compacted automatico
  - Lista messaggi fullscreen
  - linguetta con matita nel bordo inferiore della viewport per aprire form
  - Form apre in drawer/modal da bottom
  - Chiusura drawer con swipe down o click backdrop
  - Sidebar accessibile via hamburger menu
- Test ottimizzazioni mobile:
  - Pull-to-refresh: swipe down su lista messaggi carica messaggi più vecchi
  - Touch gestures: swipe left su messaggio per opzioni (delete se MASTER)
  - Popover oggetti: tap su `[oggetto]` apre popover con dettagli
  - Popover abilità: tap su `{abilità}` apre popover con stats
  - Tap fuori popover lo chiude
- Test responsive:
  - Font sizes adattati per mobile (min-font-size)
  - Touch targets > 44px (WCAG guidelines)
  - Scroll smooth anche su mobile
  - Keyboard mobile non copre textarea

**GREEN - Implementazione**:
1. Implementare layout modes desktop:
   - CSS Grid con varianti per ogni layout mode
   - Componente `layout_switcher.svelte` con pulsanti
   - Persistenza in local storage
   - Applicazione layout via CSS classes

2. Implementare layout compacted mobile:
   - Media query per < 768px
   - Lista messaggi fullscreen
   - linguetta con matita nel bordo inferiore della viewport per apertura form
   - Drawer component per form (animazione slide-up)
   - Sidebar in hamburger menu

3. Implementare ottimizzazioni mobile:
   - Pull-to-refresh con threshold detection
   - Touch gestures con Hammer.js o API nativa
   - Popover component con posizionamento intelligente
   - Touch targets aumentati via CSS
   - Viewport management per keyboard mobile

**REFACTOR - Ottimizzazione**:
- Validare che layout non rompa su dimensioni intermedie (tablet)
- Aggiungere animazioni smooth per transizioni layout
- Ottimizzare performance touch gestures (passive listeners)
- Testare con vari device reali (iOS/Android)
- Considerare PWA manifest per installazione mobile

---

### 8.11 Fase 11: Polish e Ottimizzazioni (Milestone 11)

**Obiettivo**: Performance, accessibility, edge cases

**RED - Test (da scrivere per primi)**:
- Test performance:
  - Lista con 1000+ messaggi: scroll fluido (60fps)
  - Virtual scrolling attivo per liste > 100 messaggi
  - Lazy loading: immagini avatar caricate solo quando visibili
  - Time to Interactive < 3s
  - Bundle size JavaScript < 500KB
- Test accessibility:
  - Tutti i pulsanti hanno ARIA labels descrittivi
  - Navigazione completa da keyboard (Tab, Enter, Esc)
  - Focus outline visibile su tutti gli elementi interattivi
  - Screen reader annuncia nuovi messaggi (ARIA live region)
  - Form ha label associati correttamente
  - Contrasto colori >= 4.5:1 (WCAG AA)
- Test edge cases:
  - SSE disconnessione: riconnessione automatica entro 5s
  - Network offline: mostra banner "Offline" e disabilita invio
  - Timezone: messaggi mostrano orario locale corretto
  - Testo lungo: overflow gestito con ellipsis o scroll
  - Caratteri speciali: emoji e unicode renderizzati correttamente
  - Sessione scaduta: redirect a login con messaggio
- Test logging e monitoring:
  - Errori SSE loggati in console (in dev) e Sentry (in prod)
  - Metriche performance registrate (tempo caricamento, latenza API)
  - User actions tracked (messaggi inviati, tiri dado, export)

**GREEN - Implementazione**:
1. Ottimizzazioni performance:
   - Integrare svelte-virtual per virtual scrolling
   - Lazy loading immagini con IntersectionObserver
   - Debounce/throttle su scroll handlers (200ms)
   - Code splitting per componenti pesanti
   - Memoizzazione computed values con $derived

2. Accessibility:
   - Aggiungere ARIA labels a tutti i pulsanti
   - Implementare keyboard navigation completa
   - ARIA live region per nuovi messaggi
   - Focus management per modali
   - High contrast mode support

3. Edge cases:
   - Gestione riconnessione SSE con exponential backoff
   - Network status detection (navigator.onLine)
   - Timezone handling con Intl.DateTimeFormat
   - Text overflow con CSS ellipsis + tooltip
   - Session expiry handler con redirect

4. Logging e monitoring:
   - Integrare Sentry per error tracking
   - Custom metrics con Performance API
   - Event tracking per user actions
   - Console logging strutturato (in dev mode)

**REFACTOR - Ottimizzazione**:
- Audit bundle con webpack-bundle-analyzer
- Tree shaking per rimuovere codice inutilizzato
- Preload font critici per ridurre FOUT
- Service Worker per caching assets statici
- Compression Brotli per assets in produzione

---

### 8.12 Fase 12: Testing End-to-End (Milestone 12)

**Obiettivo**: Test E2E completi

**RED - Test (da scrivere per primi)**:
- Setup Playwright e configurazione base:
  - Playwright installato e configurato
  - Database test isolato per E2E
  - Seed dati per test (users, characters, locations)
  - Cleanup automatico dopo ogni test
- Scenario 1: PLAYER invia messaggio pubblico con abilità e oggetto:
  - Login come PLAYER
  - Apri chat room
  - Digita messaggio con `{Fire Ball}` e `[Potion]`
  - Submit messaggio
  - Verifica messaggio appare in lista
  - Verifica tiro dado creato automaticamente
  - Verifica quantità oggetto decrementata
- Scenario 2: Whisper tra PLAYER e MASTER con risposta:
  - Apri due browser: PLAYER e MASTER
  - PLAYER invia whisper con `@Master@`
  - Verifica MASTER riceve messaggio
  - Verifica terzo PLAYER non vede whisper
  - MASTER risponde al whisper
  - Verifica PLAYER riceve risposta
- Scenario 3: MASTER annulla tiro di dado:
  - Login come MASTER
  - PLAYER invia messaggio con abilità
  - Tiro dado appare per MASTER
  - MASTER clicca "Annulla tiro"
  - Verifica tiro barrato per tutti
- Scenario 4: Gestione presenza e inattività:
  - PLAYER entra in chat room
  - Verifica presenza in sidebar
  - PLAYER inattivo per > CHAT_PRESENCE_TIMEOUT
  - Verifica presenza rimossa da sidebar
- Scenario 5: Esportazione chat HTML:
  - Login come MASTER
  - Chat room con 10+ messaggi
  - Click "Esporta"
  - Seleziona range date
  - Click "Scarica HTML"
  - Verifica file scaricato
  - Apri HTML, verifica contenuto
- CI/CD integration:
  - Test E2E eseguiti in GitHub Actions
  - Test su multiple browsers (Chromium, Firefox, WebKit)
  - Report coverage generato
  - Failure notificati via PR comments

**GREEN - Implementazione**:
1. Setup Playwright:
   - `npm install -D @playwright/test`
   - Config file `playwright.config.ts`
   - Script npm `test:e2e`
   - Database test isolato
   - Seed script per dati test

2. Scrivere test E2E:
   - `tests/e2e/player_message.spec.ts` (Scenario 1)
   - `tests/e2e/whisper.spec.ts` (Scenario 2)
   - `tests/e2e/dice_roll_cancel.spec.ts` (Scenario 3)
   - `tests/e2e/presence.spec.ts` (Scenario 4)
   - `tests/e2e/export.spec.ts` (Scenario 5)

3. CI/CD:
   - GitHub Actions workflow `.github/workflows/e2e.yml`
   - Setup database test in CI
   - Run E2E tests su PR e main push
   - Coverage report upload

**REFACTOR - Ottimizzazione**:
- Parallelizzare test E2E dove possibile
- Aggiungere visual regression testing (screenshot comparison)
- Creare Page Object Model per riusabilità
- Ottimizzare seed data (solo dati necessari per ogni test)
- Aggiungere retry logic per test flaky

---

## 9. Note Finali

### 9.1 Considerazioni Tecniche

**MariaDB Compatibility**:
- Il progetto usa MariaDB 10.11 in produzione, che NON supporta `LATERAL JOIN`
- NON usare Drizzle relational queries con `with: { ... }`
- Fare sempre query separate per relations

**Transazioni**:
- Usare transazioni per operazioni multi-tabella (es. insert messaggio + dadi + consumo oggetti)

**Rate Limiting**:
- Implementare rate limiting su POST messages (es. max 10/min per PLAYER)

### 9.2 Possibili Estensioni Future

- Reazioni ai messaggi (emoji)
- Thread/reply (messaggi collegati)
- Ricerca full-text nei messaggi
- Upload immagini nei messaggi
- Voice messages
- Integrazione con sistema di combattimento (round-based)

### 9.3 Documentazione Utente

Creare guide per:
- Come usare le stringhe speciali
- Come interpretare i tiri di dado
- Come usare i layout modes
- FAQ per problemi comuni

---

**Fine del Piano di Sviluppo**
