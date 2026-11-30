# Sistema di Messaggistica Privata

## Panoramica

Implementazione completa di un sistema di messaggistica privata per "Shadows of New Orleans" con supporto per:
- Messaggi IN GIOCO e FUORI GIOCO separati
- Conversazioni di gruppo con più partecipanti
- Notifiche in tempo reale via SSE
- Segnalazioni di messaggi inappropriati
- Badge di conteggio non letti

**Stato**: ✅ Completo (Fasi 1-7)

---

## 1. STRUTTURA DATABASE

### Tabelle Principali

#### `private_message_conversations`
Gestisce le conversazioni private tra personaggi.

| Campo | Tipo | Descrizione |
|-------|------|-------------|
| `id` | INT PK | Identificativo univoco |
| `type` | ENUM | 'in_game' \| 'off_game' |
| `subject` | VARCHAR(255) | Oggetto conversazione |
| `created_by_character_id` | INT FK | Creatore conversazione |
| `created_at` | DATETIME | Timestamp creazione |
| `updated_at` | DATETIME | Ultimo messaggio |

**Indici**: `type`, `created_by_character_id`, `updated_at`

#### `private_message_participants`
Many-to-many tra conversazioni e partecipanti.

| Campo | Tipo | Descrizione |
|-------|------|-------------|
| `id` | INT PK | Identificativo |
| `conversation_id` | INT FK | Conversazione |
| `character_id` | INT FK | Partecipante |
| `unread_count` | INT | Contatore denormalizzato non letti |
| `last_read_at` | DATETIME | Ultimo accesso |
| `created_at` | DATETIME | Timestamp join |

**Indici**: UNIQUE(`conversation_id`, `character_id`), `unread_count`

#### `private_messages`
Messaggi all'interno delle conversazioni.

| Campo | Tipo | Descrizione |
|-------|------|-------------|
| `id` | INT PK | Identificativo |
| `conversation_id` | INT FK | Conversazione |
| `sender_character_id` | INT FK | Mittente |
| `message` | TEXT | Contenuto |
| `reply_to_message_id` | INT FK | Risposta a (nullable) |
| `created_at` | DATETIME | Timestamp |

**Indici**: (`conversation_id`, `created_at`), `sender_character_id`, `reply_to_message_id`

#### `private_message_reports`
Segnalazioni di messaggi inappropriati.

| Campo | Tipo | Descrizione |
|-------|------|-------------|
| `id` | INT PK | Identificativo |
| `message_id` | INT FK | Messaggio segnalato |
| `reported_by_character_id` | INT FK | Chi segnala |
| `reason` | TEXT | Motivo |
| `status` | ENUM | 'pending' \| 'reviewed' \| 'dismissed' |
| `reviewed_by_character_id` | INT FK | Reviewer (nullable) |
| `reviewed_at` | DATETIME | Data revisione |
| `notes` | TEXT | Note revisione |
| `created_at` | DATETIME | Timestamp |

**Indici**: `message_id`, `reported_by_character_id`, `status`

---

## 2. REPOSITORY LAYER

### PrivateMessageRepository
**File**: `src/lib/database/repositories/private_message_repository.ts`

**Metodi principali**:
- `getConversationsForCharacter(character_id, type, options)` - Lista conversazioni con paginazione
- `getConversationById(conversation_id, character_id)` - Dettagli conversazione
- `getMessages(conversation_id, character_id, options)` - Messaggi con paginazione
- `createConversation(data)` - Crea conversazione con messaggio iniziale
- `addMessage(data)` - Aggiunge messaggio e incrementa unread_count
- `markAsRead(conversation_id, character_id)` - Azzera unread_count
- `markAsUnread(conversation_id, character_id)` - Incrementa unread_count
- `getUnreadCount(character_id, type?)` - Conteggio totale non letti
- `search(character_id, query, type)` - Ricerca in oggetto e partecipanti
- `isParticipant(conversation_id, character_id)` - Verifica permessi

**Pattern**: Query separate esplicite (NO LATERAL JOIN per compatibilità MariaDB)

### PrivateMessageReportRepository
**File**: `src/lib/database/repositories/private_message_report_repository.ts`

**Metodi**:
- `createReport(data)` - Crea segnalazione
- `getPendingReports(options)` - Lista segnalazioni pending
- `updateReportStatus(report_id, reviewer_id, status, notes)` - Aggiorna stato

---

## 3. API ENDPOINTS

### Conversazioni
```
GET    /api/private-messages/conversations
POST   /api/private-messages/conversations
GET    /api/private-messages/conversations/[id]
DELETE /api/private-messages/conversations/[id]
```

**Query params**: `type`, `limit`, `offset`, `search`, `order`

### Messaggi
```
GET  /api/private-messages/conversations/[id]/messages
POST /api/private-messages/conversations/[id]/messages
PUT  /api/private-messages/conversations/[id]/read
PUT  /api/private-messages/conversations/[id]/unread
```

### Segnalazioni
```
POST   /api/private-messages/messages/[id]/report
GET    /api/private-messages/reports
PUT    /api/private-messages/reports/[id]
```

### Real-time
```
GET /api/private-messages/stream (SSE - Server-Sent Events)
```

**Eventi SSE**:
- `new_message`: Nuovo messaggio in conversazione
- `unread_count_update`: Aggiornamento conteggi non letti
- `conversation_updated`: Conversazione aggiornata

---

## 4. STATE MANAGEMENT

### PrivateMessagingManager
**File**: `src/lib/managers/private_messaging_manager.svelte.ts`

**Pattern**: Singleton con Svelte 5 `$state()`

**State principale**:
```typescript
current_view: 'list' | 'conversation' | 'compose'
current_type: PrivateMessageType
conversations: ConversationListItem[]
current_conversation: ConversationDetails | null
messages: PrivateMessage[]
is_loading: boolean
unread_counts: { in_game: number, off_game: number }
sse_connection: EventSource | null
```

**Metodi pubblici**:
- `loadConversations()` - Fetch lista conversazioni
- `loadConversation(id)` - Fetch singola conversazione
- `createConversation(data)` - Crea conversazione
- `sendMessage(data)` - Invia messaggio
- `markAsRead(conversation_id)` - Segna letto
- `reportMessage(message_id, reason)` - Segnala messaggio
- `connectSSE()` - Connetti SSE stream
- `disconnectSSE()` - Disconnetti SSE
- `showList() / showCompose() / showConversation()` - Navigazione viste

---

## 5. COMPONENTI FRONTEND

### Directory: `src/lib/components/private_messaging/`

#### `private_messaging_container.svelte` - Container Principale
**Props**:
- `initial_view?: 'list' | 'compose'`
- `initial_type?: PrivateMessageType`
- `preselected_recipient_ids?: number[]`

**Responsabilità**:
- Header con tabs IN GIOCO / FUORI GIOCO
- Badge unread count su ogni tab
- Routing dinamico tra viste
- Gestione SSE connection lifecycle
- Inizializzazione manager

#### `conversation_list.svelte` - Lista Conversazioni
**Features**:
- Datatable responsive hover
- Ricerca debounced (300ms)
- Ordinamento per data
- Azioni inline (leggi/non letto, elimina)
- Scroll infinito per paginazione
- Loading skeleton, empty state

#### `conversation_view.svelte` - Vista Conversazione
**Features**:
- Stile WhatsApp con balloon messaggi
- Auto-scroll al bottom
- Lazy loading messaggi precedenti
- Reply preview e sistema di reply
- Tastiera Ctrl+Enter per inviare
- Mark as read automatico

#### `message_compose.svelte` - Form Nuovo Messaggio
**Features**:
- Autocomplete destinatari (custom dropdown)
- Campi soggetto e messaggio con character counter
- Validazione client
- Tipo messaggio selezionabile (IN/FUORI GIOCO)

#### `report_modal.svelte` - Modal Segnalazione
**Features**:
- Preview messaggio segnalato
- Textarea motivo con character counter
- Validazione minimo/massimo caratteri
- Feedback visivo

#### Componenti Supporto
- `message_balloon.svelte` - Singolo messaggio con styling
- `message_menu.svelte` - Menu contestuale (rispondi, segnala)
- `conversation_list_item.svelte` - Riga datatable
- `message_context.css` - Colori di contesto IN GIOCO / FUORI GIOCO

---

## 6. INTEGRAZIONI UI

### Main Menu (`src/lib/components/main_menu/main_menu.svelte`)
- Voce "Messaggi" con icona chat-dots
- Badge unread count in real-time (in_game + off_game)
- Click apre modal con vista lista

### Characters List (`src/lib/components/characters_list/characters_list.svelte`)
- Pulsante messaggio nella colonna azioni
- Click apre modal con destinatario preselezionato
- Compose view automaticamente

### Character Sheet (`src/lib/components/character_sheet/character_sheet.svelte`)
- Pulsante "Invia Messaggio" accanto al nome (solo non-owner)
- Apre modal con destinatario preselezionato
- Primary color per visibility

---

## 7. CONFIGURAZIONE

### `src/lib/config/private_messaging.ts`
```typescript
MIN_SUBJECT_LENGTH = 3
MAX_SUBJECT_LENGTH = 255
MIN_MESSAGE_LENGTH = 1
MAX_MESSAGE_LENGTH = 5000
MIN_REPORT_REASON_LENGTH = 10
MAX_REPORT_REASON_LENGTH = 1000
CONVERSATIONS_PER_PAGE = 20
MESSAGES_PER_PAGE = 50
UNREAD_BADGE_MAX_DISPLAY = 99
```

---

## 8. TESTING

### Unit Tests
- **Component Tests**: 192 test per i 5 componenti UI principali
- **Integration Tests**: 57 test per le integrazioni (main_menu, characters_list, character_sheet)
- **Manager Tests**: 30+ test per PrivateMessagingManager

**Esecuzione**:
```bash
npm run test:run -- tests/unit/components/private_messaging/
npm run test:run -- tests/unit/components/main_menu/
npm run test:run -- tests/unit/components/characters_list/
npm run test:run -- tests/unit/components/character_sheet/
```

### Copertura
- ✅ Filtering e sorting conversazioni
- ✅ Message display e reply system
- ✅ Form validation e submission
- ✅ Report modal workflow
- ✅ SSE connection e real-time updates
- ✅ Unread badge calculation
- ✅ Modal opening con preselection

---

## 9. FEATURES

### Messaggistica
- ✅ Conversazioni IN GIOCO e FUORI GIOCO separate
- ✅ Messaggi di gruppo con multipli partecipanti
- ✅ Sistema di reply con preview
- ✅ Ricerca in oggetto e partecipanti
- ✅ Ordinamento per data
- ✅ Paginazione conversazioni e messaggi

### Notifiche
- ✅ Badge unread count real-time
- ✅ SSE per nuovi messaggi
- ✅ Browser notifications (opzionale)
- ✅ Toast quando modal chiuso
- ✅ Auto-reconnect SSE

### Permessi
- ✅ Verifica partecipante conversazione
- ✅ Anti-duplicati segnalazioni
- ✅ Admin/Master possono revisionare segnalazioni

### UX
- ✅ Auto-scroll messaggi al bottom
- ✅ Loading skeletons
- ✅ Empty states friendly
- ✅ Character counter in form
- ✅ Debounced search

---

## 10. FILES CRITICI

**Database**:
- `src/lib/database/schema.ts` - Schema (4 tabelle)
- `src/lib/database/repositories/private_message_repository.ts`
- `src/lib/database/repositories/private_message_report_repository.ts`
- `src/lib/database/mappers/private_message_mapper.ts`

**Backend**:
- `src/lib/config/private_messaging.ts`
- `src/lib/types/private_messages.ts`
- `src/routes/api/private-messages/` - Tutti gli endpoint

**Frontend**:
- `src/lib/managers/private_messaging_manager.svelte.ts`
- `src/lib/components/private_messaging/` - Tutti i 5 componenti

**Tests**:
- `tests/unit/components/private_messaging/` - 4 file con 192 test
- `tests/unit/components/main_menu/main_menu_integration.test.ts` - 20 test
- `tests/unit/components/characters_list/characters_list_integration.test.ts` - 17 test
- `tests/unit/components/character_sheet/character_sheet_integration.test.ts` - 20 test

---

## 11. CHECKLIST FEATURES

- [x] Database schema (4 tabelle)
- [x] Repository layer (2 repository)
- [x] API endpoints completi
- [x] SSE infrastructure
- [x] State management
- [x] Componenti UI (5 principali + supporto)
- [x] Integrazioni UI (menu, characters_list, character_sheet)
- [x] Unit tests (249 test totali)
- [x] Type safety
- [x] Validazioni client/server
- [x] Real-time updates via SSE
- [x] Browser notifications
- [x] Permessi e security checks

---

## 12. NOTE IMPORTANTI

### MariaDB Compatibility
- NO LATERAL JOIN - usare query separate esplicite
- Repository pattern evita query N+1
- Indici su colonne critiche per performance

### Real-time Updates
- SSE connection mantiene aperta per tutta sessione
- Reconnect automatico su disconnect
- Heartbeat ogni 30s per keep-alive
- Badge aggiornato in real-time via $derived

### Accessibility
- Keyboard navigation completa
- ARIA labels su pulsanti icona
- Screen reader friendly
- Focus management

---

## 13. PROSSIMI STEP (Fase 8-9)

### Fase 8: E2E Testing
- Test con Chrome DevTools MCP
- Scenari completi: creazione, invio, reply, segnalazione
- Accessibility audit
- Performance testing

### Fase 9: Documentation
- Update CLAUDE.md (fatto)
- Creare migration script
- Deployment checklist
- Production monitoring

