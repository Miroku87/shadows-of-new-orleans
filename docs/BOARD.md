# Bacheca

# Frontend

- tutto il frontend della bacheca sarà gestito da componenti visualizzati all'interno di un modale dedicato
- non ci saranno rotte sveltekit apposite
- sarà possibile aprire il modal tramite URL inserendo i seguenti parametri:
  - action:openboard
  - section_id?:int
  - thread_id?:int

## Vista principale

- azioni SOLO PER MASTER e ADMIN
  - crea una nuova macro sezione
  - elimina macro sezione (di conseguenza elimina tutte le sottosezioni, i thread e le risposte ai thread)
- azioni per MASTER, ADMIN e MODERATORI (della macrosezione)
  - modifica macro sezione
  - modifica ordine macro sezioni
- badge globale con numero totale messaggi non letti nella bacheca
- divisione in macro sezioni
  - titolo della macro sezione
  - badge con numero messaggi non letti nella macro sezione
  - azioni solo per master e admin
    - elimina macro sezione (di conseguenza elimina tutti thread e le risposte ai thread)
  - azioni per master, admin e moderatori (della macrosezione)
    - aggiungi sottosezione
    - modifica ordine sottosezioni
  - ogni macro sezione è divisa in sottosezioni
    - info della sezione
      - titolo della sezione
      - data di creazione
      - numero di thread nella sezione
      - badge con numero messaggi non letti nella sottosezione
    - cliccabile per aprire la lista dei thread della sezione
    - azioni solo per master e admin
      - elimina sottosezione (di conseguenza elimina tutti thread e le risposte ai thread)
    - azioni per master, admin e moderatori (della sottosezione o della macrosezione parente)
      - modifica sottosezione

## Vista della sezione

- azioni
  - campo di ricerca thread
    - ricerca per autore, titolo del thread, testo dei messaggi
    - la ricerca filtra su tutti i thread della sezione (non solo quelli nella pagina corrente)
    - la ricerca considera solo i thread accessibili dall'utente corrente (master, admin e moderatori possono sempre vedere tutto)
  - ordinamento dei thread in base alla data di creazione (discendente di default: più recenti prima)
    - i thread pinnati rimangono sempre in cima
- thread pinnati
  - lista uguale a quella dei thread normali, ma separata e ben riconoscibile
  - azioni per master, admin e moderatori (della sottosezione o della macrosezione parente):
    - modifica ordine dei thread pinnati
- paginazione della lista dei thread **superiore**
  - elenco con la possibilità di scegliere quanti thread visualizzare in una pagina (10, 50, 100)
- lista di thread
  - info dei thread nella lista
    - titolo del thread
    - immagine profilo autore in un cerchio tutto a sinistra
    - nome autore
    - data di creazione
    - badge con numero messaggi non letti nel thread
    - breve estratto dell'ultimo messaggio scritto
    - azioni
      - segna come letto/non letto
      - toggle notifiche thread (icona campanella: barrata per disattivare, non barrata per attivare)
      - per master, admin e moderatori (della sottosezione o della macrosezione parente)
        - modifica lista di chi può vedere il thread
        - elimina thread (di conseguenza elimina tutte le risposte)
- paginazione della lista dei thread **inferiore**
  - elenco con la possibilità di scegliere quanti thread visualizzare in una pagina (10, 50, 100)

## Vista del thread

- breadcrumbs con macrosezione e sezione
- colonna con lista di messaggi
  - layout messaggio a due colonne
    - informazioni
      - immagine profilo dell'autore (in un cerchio)
      - nome dell'autore
      - ruolo dell'autore
      - badge "Moderatore" se l'autore è moderatore della sottosezione o della macrosezione parente (ma non è admin o master)
      - data creazione messaggio
      - azioni:
        - cita questo messaggio: la pagina scrolla al form di invio messaggi e inserisce automaticamente la citazione del messaggio in cui si è cliccato questo pulsante
        - toggle notifiche per questo thread (icona campanella: barrata per disattivare, non barrata per attivare)
        - segnala messaggio: crea automaticamente un thread nella sezione dedicata alle segnalazioni (visibile solo a master e admin) con riferimento al messaggio segnalato e nome del segnalatore
        - solo per autore del messaggio
          - entro X tempo dalla creazione ci sarà un pulsante "modifica" per poter correggere il post
          - X sarà stabilito in una variabile d'ambiente
        - per master, admin e moderatori (della sottosezione o della macrosezione parente)
          - elimina thread (se il pulsante è sul messaggio di inizio thread)
          - elimina singola risposta (se il pulsante è su una risposta al thread)
          - pulsante "modifica" (sempre disponibile, non limitato da tempo)
    - messaggio
      - messaggio scritto dall'autore, potrà contenere HTML base (lo stesso che è possibile inserire nel public background della scheda personaggio)
      - le immagini devono sempre essere centrate e da sole sulla propria riga
      - se il messaggio è una citazione, mostrare il messaggio citato in un blockquote con link al messaggio originale
- in fondo ai messaggi ci sarà il form per rispondere
  - componente [BoardMessageForm](#componente-boardmessageform)
  - checkbox per abilitare le notifiche del thread
    - il valore di default di questa checkbox è determinato dalla preferenza dell'utente sulle notifiche della sezione
    - se l'utente ha già impostato una preferenza per questo thread, il valore di default sarà quello della preferenza esistente
  - Pulsante "Invia Risposta"

## Vista Modifica Risposta

- form per modificare la risposta
  - componente [BoardMessageForm](#componente-boardmessageform)
    - l'area di testo conterrà già il testo della risposta da modificare
  - Pulsante "Invia Modifica"

## Vista Nuovo/Modifica Thread

- form per creare o modificare il thread
  - campo di testo per il titolo del thread
    - in caso di modifica conterrà già il titolo esistente
  - componente [BoardMessageForm](#componente-boardmessageform)
    - in caso di modifica conterrà già il messaggio esistente
  - checkbox per abilitare le notifiche del thread
    - il valore di default di questa checkbox è determinato dalla preferenza dell'utente sulle notifiche della sezione
    - se l'utente ha già impostato una preferenza per questo thread, il valore di default sarà quello della preferenza esistente
  - per admin, master e moderatori (della sottosezione o della macrosezione parente):
    - checkbox per pinnare il thread
    - area di testo con autocompletamento per decidere quali personaggi potranno visualizzare il thread
      - componente InputAutocomplete con in ingresso i nomi di tutti gli utenti, prendere come esempio la creazione di un nuovo messaggio privato
      - in caso di modifica conterrà già i nomi di chi può visualizzare (se presenti)
      - nota: i personaggi selezionati qui devono essere un sottoinsieme di quelli che possono accedere alla sottosezione parente
  - Pulsante "Crea Thread" (o "Modifica Thread" in caso di modifica)

## Vista Nuova/Modifica Macro Sezione

- campo di testo per il nome della macro sezione
  - in caso di modifica conterrà già il nome della macro sezione
- area di testo con autocompletamento per decidere quali personaggi potranno visualizzare la Macro Sezione
  - componente in stile InputAutocomplete ma con TextArea invece di TextInput con in ingresso i nomi di tutti gli utenti, prendere come esempio la creazione di un nuovo messaggio privato
    - in caso di modifica conterrà già i nomi di chi può visualizzare (se presenti)
- area di testo con autocompletamento per decidere quali personaggi saranno moderatori della Macro Sezione
  - componente in stile InputAutocomplete ma con TextArea invece di TextInput con in ingresso i nomi di tutti gli utenti, prendere come esempio la creazione di un nuovo messaggio privato
    - in caso di modifica conterrà già i nomi dei moderatori (se presenti)
    - nota: i moderatori di una macrosezione sono automaticamente moderatori di tutte le sue sottosezioni
- checkbox per abilitare le notifiche della macrosezione
  - il valore di default è false
- Pulsante "Crea Macro Sezione" (o "Modifica Macro Sezione" in caso di modifica)

## Vista Nuova/Modifica Sottosezione

- campo di testo per il nome della sottosezione
  - in caso di modifica conterrà già il nome della sottosezione
- area di testo con autocompletamento per decidere quali personaggi potranno visualizzare la Sottosezione
  - componente in stile InputAutocomplete ma con TextArea invece di TextInput con in ingresso i nomi di tutti gli utenti, prendere come esempio la creazione di un nuovo messaggio privato
    - in caso di modifica conterrà già i nomi di chi può visualizzare (se presenti)
    - nota: i personaggi selezionati qui devono essere un sottoinsieme di quelli che possono accedere alla macro sezione parente
- area di testo con autocompletamento per decidere quali personaggi saranno moderatori della Sottosezione
  - componente in stile InputAutocomplete ma con TextArea invece di TextInput con in ingresso i nomi di tutti gli utenti, prendere come esempio la creazione di un nuovo messaggio privato
    - in caso di modifica conterrà già i nomi dei moderatori (se presenti)
    - nota: i moderatori della sottosezione sono indipendenti dai moderatori della macrosezione parente (non serve essere moderatore della macrosezione per moderare la sottosezione)
- checkbox per abilitare le notifiche della sottosezione
  - il valore di default di questa checkbox è determinato dalla preferenza dell'utente sulle notifiche della macrosezione parente
- Pulsante "Crea Sottosezione" (o "Modifica Sottosezione" in caso di modifica)

## Vista di Modifica Ordine

- riutilizzabile sia per macro sezioni, sottosezioni e thread pinnati
- lista con i nomi degli elementi da essere riordinati
- handle per poter trascinare l'elemento nel nuovo posto
  - sia mobile che PC
- Pulsante "Salva Ordine"

## Componente BoardMessageForm {#componente-boardmessageform}

- editor WYSIWYG (utilizzare Quill o equivalente per Svelte se disponibile)
- pulsantiera per inserire l'HTML base
  - lo stesso che è possibile inserire nel public background della scheda personaggio
  - formattazione del testo (grassetto, italico, sottolineato, colore)
  - elenchi puntati
  - inserimento immagine (da URL, no upload)
    - nessuna validazione sul dominio o formato dell'URL
  - blockquote per citazioni
- area di testo
  - l'utente non vede il codice HTML ma vede la formattazione e le immagini in tempo reale come se scrivesse su Word o Google Drive Docs
- variabile interna per salvare l'id del messaggio da citare
  - quando viene impostata, inserisce automaticamente un blockquote con il testo del messaggio citato e un link di riferimento

# Backend

## Regole di ereditarietà e permessi

### Visibilità (allowed_characters)
- Le sottosezioni ereditano automaticamente le restrizioni di visibilità della macro sezione parente
- Una sottosezione può avere restrizioni aggiuntive (più restrittive) ma non può essere meno restrittiva della macro sezione
- I thread ereditano automaticamente le restrizioni di visibilità della sottosezione parente
- Un thread può avere restrizioni aggiuntive (più restrittive) ma non può essere meno restrittivo della sottosezione
- Master e admin possono sempre leggere tutto, indipendentemente da `allowed_characters`

### Notifiche
- Se le notifiche sono abilitate per una macro sezione:
  - Tutte le nuove sottosezioni avranno le notifiche abilitate di default
  - Tutti i nuovi thread nelle sottosezioni avranno le notifiche abilitate di default
  - L'utente riceve notifiche solo per i thread/messaggi a cui può accedere
- Se le notifiche vengono disabilitate per una macro sezione:
  - Tutte le sottosezioni di quella macro sezione avranno le notifiche disabilitate
  - Tutti i thread di quella macro sezione avranno le notifiche disabilitate
  - Le preferenze individuali su thread specifici vengono sovrascritte
- Se le notifiche sono abilitate per una sottosezione:
  - Tutti i nuovi thread di quella sottosezione avranno le notifiche abilitate di default
- Se le notifiche vengono disabilitate per una sottosezione:
  - Tutti i thread di quella sottosezione avranno le notifiche disabilitate
  - Le preferenze individuali su thread specifici vengono sovrascritte

### Moderatori
- I moderatori sono utenti che hanno poteri di moderazione su specifiche sezioni della bacheca
- **Ereditarietà automatica**: se un utente è moderatore di una macrosezione, lo è automaticamente anche di tutte le sue sottosezioni
- **Indipendenza**: i moderatori di una sottosezione sono indipendenti dai moderatori della macrosezione parente (non è necessario essere moderatore della macrosezione per moderare una sottosezione)
- **Permessi**: i moderatori possono fare tutto ciò che fanno admin e master ECCETTO:
  - Eliminare macrosezioni
  - Eliminare sottosezioni
- **Visibilità delle azioni**: i moderatori vedono le azioni di moderazione solo per le sezioni in cui hanno il ruolo di moderatore (o le macrosezioni delle quali moderano le sottosezioni)
- **Badge visibile**: i moderatori hanno un badge "Moderatore" visibile nei loro messaggi, ma solo nelle sezioni che moderano
- Master e admin possono sempre moderare tutto, indipendentemente dalle assegnazioni di moderatori

### Validazione HTML
- I messaggi possono contenere solo HTML di una whitelist predefinita
- Tag permessi: `<p>`, `<br>`, `<strong>`, `<em>`, `<u>`, `<span>` (con style per colore), `<ul>`, `<ol>`, `<li>`, `<img>` (con src e alt), `<blockquote>`, `<a>` (per link interni ai messaggi citati)
- Tutti gli altri tag devono essere sanitizzati lato server per prevenire XSS

## Nuovi Endpoint

### Sezioni (Macro e Sotto)

- `GET /api/board/sections?type=[macrosection|subsection|undefined]`
  - Ritorna tutte le sezioni del tipo specificato
  - Se type non è specificato, ritorna tutte le sezioni
  - Ogni sezione include:
    - Informazioni sulla sezione (id, title, type, created_at, parent_id se sottosezione)
    - allowed_characters
    - moderator_characters: lista dei character_id dei moderatori della sezione
    - notifications_enabled per l'utente corrente
    - unread_count: numero di messaggi non letti nella sezione per l'utente corrente
    - breadcrumb_data: riferimenti alla macro sezione parente (se sottosezione)

- `POST /api/board/sections`
  - payload body:
    - type: [macrosection|subsection]
    - parent_id: int (obbligatorio se type=subsection)
    - title: string
    - allowed_characters: int[]|undefined
      - validazione: se sottosezione, deve essere sottoinsieme di allowed_characters della macro sezione parente
    - moderator_character_ids: int[]|undefined
      - lista degli ID dei personaggi che saranno moderatori della sezione
    - notifications_enabled: boolean|undefined (default: false)
  - validazione: solo master e admin possono creare sezioni

- `GET /api/board/sections/{id}`
  - Ritorna i dettagli della sezione specificata
  - Include thread paginati se è una sottosezione
  - Include unread_count per ogni thread
  - Include moderator_characters: lista completa dei moderatori della sezione

- `PUT /api/board/sections/{id}`
  - payload body:
    - title: string
    - allowed_characters: int[]|undefined
      - validazione: se sottosezione, deve essere sottoinsieme di allowed_characters della macro sezione parente
    - moderator_character_ids: int[]|undefined
      - lista degli ID dei personaggi che saranno moderatori della sezione
  - validazione: solo master, admin e moderatori (della sezione o della macrosezione parente se sottosezione) possono modificare, MA solo master e admin possono modificare moderator_character_ids

- `DELETE /api/board/sections/{id}`
  - elimina a cascata sottosezioni, thread e risposte dei thread
  - validazione: solo master e admin (i moderatori NON possono eliminare sezioni)

- `POST /api/board/sections/{id}/notifications`
  - payload body:
    - enabled: boolean
  - Se enabled=false su una macro sezione:
    - Disabilita le notifiche su tutte le sottosezioni
    - Disabilita le notifiche su tutti i thread
  - Se enabled=false su una sottosezione:
    - Disabilita le notifiche su tutti i thread della sottosezione

- `PUT /api/board/sections/order`
  - payload body:
    - type: [macrosection|subsection]
    - parent_id: int|null (null per macro sezioni, id della macro sezione per sottosezioni)
    - order: int[] (array di section_id nell'ordine desiderato)
  - validazione: master, admin e moderatori (delle sezioni interessate)

- `GET /api/board/sections/{id}/moderators`
  - Ritorna la lista completa dei moderatori della sezione specificata
  - Include informazioni sui moderatori (id, name, image_url)
  - validazione: accessibile a tutti gli utenti che possono visualizzare la sezione

- `POST /api/board/sections/{id}/moderators`
  - payload body:
    - character_id: int
  - Aggiunge un moderatore alla sezione
  - validazione: solo master e admin possono aggiungere moderatori

- `DELETE /api/board/sections/{id}/moderators/{character_id}`
  - Rimuove un moderatore dalla sezione
  - validazione: solo master e admin possono rimuovere moderatori

### Thread

- `GET /api/board/threads?section_id={id}&search={query}&page={n}&per_page={n}&pinned_only={boolean}`
  - Ritorna i thread della sezione specificata
  - search: cerca in titolo thread, nome autore, contenuto messaggi (solo nei thread accessibili dall'utente)
  - page e per_page per paginazione (cursor-based suggerita per performance)
  - pinned_only: se true, ritorna solo thread pinnati
  - Ogni thread include:
    - Informazioni base (id, title, author, created_at, is_pinned)
    - unread_count per l'utente corrente
    - last_message_preview: estratto dell'ultimo messaggio
    - notifications_enabled per l'utente corrente

- `POST /api/board/threads`
  - payload body:
    - section_id: int
    - title: string
      - validazione: numero di caratteri massimo impostabile da variabile d'ambiente. Default: 50
    - message: string
      - validazione: il messaggio potrà contenere HTML base (whitelist definita sopra)
    - is_pinned: boolean|null|undefined
      - validazione: solo master, admin e moderatori (della sottosezione o della macrosezione parente) possono impostarlo
    - allowed_characters: int[]|undefined
      - validazione: solo master, admin e moderatori (della sottosezione o della macrosezione parente) possono impostarlo
      - validazione: deve essere sottoinsieme di allowed_characters della sottosezione parente
    - notifications_enabled: boolean|undefined

- `GET /api/board/threads/{id}`
  - Ritorna il thread con tutti i suoi messaggi (paginati)
  - Include breadcrumb_data (macro sezione e sottosezione)
  - Include is_moderator: boolean che indica se l'utente corrente è moderatore della sezione (utile per mostrare il badge)
  - Segna automaticamente i messaggi come letti per l'utente corrente

- `PUT /api/board/threads/{id}`
  - payload body:
    - title: string (opzionale)
    - message: string (opzionale, modifica il primo messaggio del thread)
    - is_pinned: boolean (opzionale)
    - allowed_characters: int[] (opzionale)
  - validazione:
    - Per title e message: se il personaggio NON è admin, master o moderatore deve essere l'autore E non può essere passato più di X tempo dalla data di creazione. X sarà impostabile in una variabile d'ambiente
    - Per is_pinned e allowed_characters: master, admin e moderatori (della sottosezione o della macrosezione parente)

- `DELETE /api/board/threads/{id}`
  - elimina a cascata le risposte del thread
  - validazione:
    - master, admin e moderatori (della sottosezione o della macrosezione parente) possono sempre eliminare
    - altrimenti, se il personaggio è l'autore può eliminare SOLO entro X tempo dalla data di creazione. X sarà impostabile in una variabile d'ambiente

- `PUT /api/board/threads/order`
  - payload body:
    - section_id: int
    - order: int[] (array di thread_id pinnati nell'ordine desiderato)
  - validazione: master, admin e moderatori (della sottosezione o della macrosezione parente)
  - applica solo ai thread pinnati della sezione

### Risposte ai Thread

- `POST /api/board/threads/{id}/replies`
  - payload body:
    - message: string
      - validazione: il messaggio potrà contenere HTML base (whitelist definita sopra)
    - quoted_message_id: int|null
      - validazione: controllare che il messaggio con quell'id esista e appartenga al thread corrente
      - se presente, viene usato per renderizzare la citazione nel frontend

- `PATCH /api/board/threads/{thread_id}/replies/{reply_id}`
  - payload body:
    - message: string
    - quoted_message_id: int|null
  - validazione:
    - master, admin e moderatori (della sottosezione o della macrosezione parente) possono sempre modificare
    - altrimenti, se il personaggio è l'autore può modificare SOLO entro X tempo dalla data di creazione. X sarà impostabile in una variabile d'ambiente

- `DELETE /api/board/threads/{thread_id}/replies/{reply_id}`
  - elimina la singola risposta di un thread
  - validazione:
    - master, admin e moderatori (della sottosezione o della macrosezione parente) possono sempre eliminare
    - altrimenti, se il personaggio è l'autore può eliminare SOLO entro X tempo dalla data di creazione. X sarà impostabile in una variabile d'ambiente

### Notifiche e Stato Letto/Non Letto

- `POST /api/board/threads/{id}/notifications`
  - payload body:
    - enabled: boolean
  - Abilita/disabilita le notifiche per il thread specificato per l'utente corrente
  - Questa preferenza viene sovrascritta se le notifiche vengono disabilitate a livello di sezione o macro sezione

- `POST /api/board/threads/{id}/read`
  - Segna il thread come letto per l'utente corrente
  - Segna tutti i messaggi del thread come letti

- `POST /api/board/threads/{id}/unread`
  - Segna il thread come non letto per l'utente corrente

- `POST /api/board/threads/{thread_id}/replies/{reply_id}/read`
  - Segna il singolo messaggio come letto per l'utente corrente

### Segnalazioni

- `POST /api/board/reports`
  - payload body:
    - message_id: int (id del messaggio da segnalare)
    - reason: string (opzionale, motivazione della segnalazione)
  - Crea automaticamente un thread nella sezione dedicata alle segnalazioni
  - La sezione è identificata da una variabile d'ambiente `REPORTS_SECTION_ID`
  - Se la variabile è vuota o la sezione non esiste, ritorna errore con messaggio tramite `appStateManager.message`
  - Il thread creato contiene:
    - Link al messaggio segnalato
    - Nome del segnalatore
    - Motivazione (se fornita)
    - Data e ora della segnalazione
  - Solo master e admin possono visualizzare la sezione delle segnalazioni

### Stream Real-Time

- `GET /api/board/stream`
  - Server-Sent Events (SSE)
  - invia informazioni in real-time al client su:
    - nuovi messaggi in arrivo su thread le cui notifiche sono attive per l'utente
    - aggiornamento dei counter di messaggi non letti (globale, per macro sezione, per sottosezione, per thread)
  - eventi inviati solo per contenuti accessibili dall'utente corrente

## Variabili d'ambiente

- `BOARD_THREAD_TITLE_MAX_LENGTH`: Numero massimo di caratteri per il titolo di un thread (default: 50)
- `BOARD_EDIT_TIME_LIMIT`: Tempo massimo in secondi entro cui un utente non-admin può modificare/eliminare i propri messaggi (default: 300 = 5 minuti)
- `REPORTS_SECTION_ID`: ID della sottosezione dedicata alle segnalazioni (solo master e admin possono accedere). Se vuota, la funzione di segnalazione è disabilitata
- `BOARD_ALLOWED_HTML_TAGS`: Lista dei tag HTML permessi nei messaggi (default: p,br,strong,em,u,span,ul,ol,li,img,blockquote,a)

## Note tecniche aggiuntive

### Paginazione
- Considerare cursor-based pagination invece di offset-based per migliorare le performance con dataset grandi
- Utilizzare `created_at` o `id` come cursore
- Esempio: `GET /api/board/threads?section_id=1&after_id=100&limit=50`

### Caching
- Considerare caching per:
  - Lista delle macro sezioni (cambia raramente)
  - Conteggio messaggi non letti (invalidare su nuovo messaggio)
  - allowed_characters di sezioni (per validazione veloce)

### Indici database (da discutere nella fase di progettazione DB)
- Indice su `section_id` per query veloci dei thread
- Indice su `thread_id` per query veloci delle risposte
- Indice composito su `user_id` + `thread_id` per stato letto/non letto
- Full-text search index su `title` e `message` per la ricerca

## Struttura Database

Tutte le tabelle seguono i pattern e le convenzioni del database esistente:
- Nomi tabelle e colonne: `snake_case`
- Primary key: `id INT PRIMARY KEY AUTO_INCREMENT`
- Foreign key: `[tabella]_id` con comportamento `ON DELETE CASCADE` o `SET NULL` dove appropriato
- Timestamp: `datetime` per timestamp business, `timestamp` con `DEFAULT CURRENT_TIMESTAMP` per tracking sistema
- Indici: singoli, compositi e unique dove necessario per performance e integrità

### Tabella board_sections

Macrosezioni e sottosezioni della bacheca.

```sql
board_sections:
  - id: INT PRIMARY KEY AUTO_INCREMENT
  - type: ENUM('macrosection', 'subsection') NOT NULL
  - parent_id: INT NULL (FK a board_sections.id) -- NULL per macrosezioni, riferimento per sottosezioni
  - title: VARCHAR(255) NOT NULL
  - display_order: INT NOT NULL DEFAULT 0 -- Per ordinamento custom
  - created_at: DATETIME NOT NULL
  - updated_at: DATETIME NOT NULL

Vincoli:
  - FOREIGN KEY (parent_id) REFERENCES board_sections(id) ON DELETE CASCADE
  - CHECK: se type='subsection' allora parent_id NOT NULL
  - CHECK: se type='macrosection' allora parent_id IS NULL

Indici:
  - PRIMARY KEY (id)
  - INDEX idx_type (type) -- Per query "tutte le macrosezioni" o "tutte le sottosezioni"
  - INDEX idx_parent_order (parent_id, display_order) -- Per query "sottosezioni di una macro in ordine"
  - INDEX idx_display_order (display_order) -- Per ordinamento generale
```

**Note implementative:**
- `display_order` permette ordinamento custom sia per macrosezioni che per sottosezioni
- Eliminando una macrosezione, tutte le sue sottosezioni vengono eliminate (CASCADE)
- `updated_at` viene aggiornato ad ogni modifica della sezione

### Tabella board_section_moderators

Tabella many-to-many per gestire l'assegnazione dei moderatori alle sezioni.

```sql
board_section_moderators:
  - id: INT PRIMARY KEY AUTO_INCREMENT
  - section_id: INT NOT NULL (FK a board_sections.id)
  - character_id: INT NOT NULL (FK a characters.id)
  - created_at: DATETIME NOT NULL

Vincoli:
  - UNIQUE KEY unique_section_moderator (section_id, character_id) -- Previene duplicati
  - FOREIGN KEY (section_id) REFERENCES board_sections(id) ON DELETE CASCADE
  - FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE

Indici:
  - PRIMARY KEY (id)
  - UNIQUE INDEX idx_unique_section_moderator (section_id, character_id)
  - INDEX idx_character_id (character_id) -- Per query "sezioni moderate da utente X"
  - INDEX idx_section_id (section_id) -- Per query "moderatori della sezione Y"
```

**Note implementative:**
- Quando si elimina una sezione, tutti i moderatori associati vengono automaticamente rimossi (CASCADE)
- Quando si elimina un personaggio, tutte le sue assegnazioni come moderatore vengono rimosse (CASCADE)
- L'indice unico previene che lo stesso personaggio sia assegnato più volte come moderatore della stessa sezione

### Tabella board_section_allowed_characters

Tabella many-to-many per gestire quali personaggi possono visualizzare una sezione.

```sql
board_section_allowed_characters:
  - id: INT PRIMARY KEY AUTO_INCREMENT
  - section_id: INT NOT NULL (FK a board_sections.id)
  - character_id: INT NOT NULL (FK a characters.id)
  - created_at: DATETIME NOT NULL

Vincoli:
  - UNIQUE KEY unique_section_character (section_id, character_id) -- Previene duplicati
  - FOREIGN KEY (section_id) REFERENCES board_sections(id) ON DELETE CASCADE
  - FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE

Indici:
  - PRIMARY KEY (id)
  - UNIQUE INDEX idx_unique_section_character (section_id, character_id)
  - INDEX idx_character_id (character_id) -- Per query "sezioni visibili a personaggio X"
  - INDEX idx_section_id (section_id) -- Per query "chi può vedere sezione Y"
```

**Note implementative:**
- Se la tabella è vuota per una sezione, significa che la sezione è visibile a tutti
- Admin e master possono sempre vedere tutto, indipendentemente da questa tabella
- Validazione applicativa: allowed_characters di una sottosezione deve essere sottoinsieme della macrosezione parente

### Tabella board_threads

Thread di discussione all'interno delle sottosezioni.

```sql
board_threads:
  - id: INT PRIMARY KEY AUTO_INCREMENT
  - section_id: INT NOT NULL (FK a board_sections.id)
  - author_character_id: INT NOT NULL (FK a characters.id)
  - title: VARCHAR(255) NOT NULL
  - is_pinned: BOOLEAN NOT NULL DEFAULT FALSE
  - pin_order: INT NULL -- Ordine dei thread pinnati (NULL se non pinnato)
  - status: ENUM('active', 'deleted') NOT NULL DEFAULT 'active' -- Soft delete
  - created_at: DATETIME NOT NULL
  - updated_at: DATETIME NOT NULL
  - last_message_at: DATETIME NOT NULL -- Timestamp dell'ultimo messaggio (per ordinamento)

Vincoli:
  - FOREIGN KEY (section_id) REFERENCES board_sections(id) ON DELETE CASCADE
  - FOREIGN KEY (author_character_id) REFERENCES characters(id) ON DELETE SET NULL
  - CHECK: se is_pinned=TRUE allora pin_order NOT NULL
  - CHECK: se is_pinned=FALSE allora pin_order IS NULL

Indici:
  - PRIMARY KEY (id)
  - INDEX idx_section_status (section_id, status) -- Per query "thread attivi di sezione X"
  - INDEX idx_section_last_message (section_id, last_message_at DESC) -- Per ordinamento per attività
  - INDEX idx_section_pinned (section_id, is_pinned, pin_order) -- Per thread pinnati in ordine
  - INDEX idx_author (author_character_id) -- Per query "thread creati da personaggio X"
  - INDEX idx_created (created_at DESC) -- Per ordinamento cronologico
```

**Note implementative:**
- Soft delete: quando un thread viene "eliminato", `status` diventa 'deleted' ma il record rimane
- `last_message_at` viene aggiornato ad ogni nuovo messaggio per permettere ordinamento per attività
- `pin_order` gestisce l'ordine custom dei thread pinnati (solo i pinnati hanno un valore non-NULL)
- Eliminando una sezione, tutti i suoi thread vengono eliminati (CASCADE)
- Eliminando un personaggio, i suoi thread rimangono ma `author_character_id` diventa NULL

### Tabella board_thread_allowed_characters

Tabella many-to-many per gestire quali personaggi possono visualizzare un thread specifico.

```sql
board_thread_allowed_characters:
  - id: INT PRIMARY KEY AUTO_INCREMENT
  - thread_id: INT NOT NULL (FK a board_threads.id)
  - character_id: INT NOT NULL (FK a characters.id)
  - created_at: DATETIME NOT NULL

Vincoli:
  - UNIQUE KEY unique_thread_character (thread_id, character_id) -- Previene duplicati
  - FOREIGN KEY (thread_id) REFERENCES board_threads(id) ON DELETE CASCADE
  - FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE

Indici:
  - PRIMARY KEY (id)
  - UNIQUE INDEX idx_unique_thread_character (thread_id, character_id)
  - INDEX idx_character_id (character_id) -- Per query "thread visibili a personaggio X"
  - INDEX idx_thread_id (thread_id) -- Per query "chi può vedere thread Y"
```

**Note implementative:**
- Se la tabella è vuota per un thread, significa che il thread è visibile a tutti (che possono vedere la sezione)
- Admin e master possono sempre vedere tutto, indipendentemente da questa tabella
- Validazione applicativa: allowed_characters di un thread deve essere sottoinsieme della sottosezione parente

### Tabella board_messages

Messaggi della bacheca (primo messaggio del thread + tutte le risposte).

```sql
board_messages:
  - id: INT PRIMARY KEY AUTO_INCREMENT
  - thread_id: INT NOT NULL (FK a board_threads.id)
  - author_character_id: INT NULL (FK a characters.id)
  - message_html: TEXT NOT NULL -- Contenuto HTML sanitizzato
  - quoted_message_id: INT NULL (FK a board_messages.id) -- Messaggio citato
  - is_first_message: BOOLEAN NOT NULL DEFAULT FALSE -- TRUE solo per il primo messaggio del thread
  - status: ENUM('active', 'edited', 'deleted') NOT NULL DEFAULT 'active'
  - created_at: DATETIME NOT NULL
  - edited_at: DATETIME NULL -- Timestamp ultima modifica
  - deleted_at: DATETIME NULL -- Timestamp eliminazione (soft delete)

Vincoli:
  - FOREIGN KEY (thread_id) REFERENCES board_threads(id) ON DELETE CASCADE
  - FOREIGN KEY (author_character_id) REFERENCES characters(id) ON DELETE SET NULL
  - FOREIGN KEY (quoted_message_id) REFERENCES board_messages(id) ON DELETE SET NULL
  - CHECK: solo un messaggio per thread può avere is_first_message=TRUE

Indici:
  - PRIMARY KEY (id)
  - INDEX idx_thread_created (thread_id, created_at) -- Per query "messaggi di thread X in ordine cronologico"
  - INDEX idx_thread_status (thread_id, status) -- Per query "messaggi attivi di thread X"
  - INDEX idx_author (author_character_id) -- Per query "messaggi scritti da personaggio X"
  - INDEX idx_first_message (thread_id, is_first_message) -- Per trovare rapidamente il primo messaggio
  - INDEX idx_quoted (quoted_message_id) -- Per trovare citazioni di un messaggio
```

**Note implementative:**
- Soft delete: quando un messaggio viene "eliminato", `status` diventa 'deleted' e `deleted_at` viene impostato
- `status='edited'` indica che il messaggio è stato modificato dopo la creazione
- `is_first_message=TRUE` identifica il primo messaggio del thread (quello con il titolo)
- Eliminando un thread, tutti i suoi messaggi vengono eliminati (CASCADE)
- Eliminando un personaggio, i suoi messaggi rimangono ma `author_character_id` diventa NULL
- `quoted_message_id` diventa NULL se il messaggio citato viene eliminato

### Tabella board_user_section_preferences

Preferenze utente per le notifiche delle sezioni.

```sql
board_user_section_preferences:
  - id: INT PRIMARY KEY AUTO_INCREMENT
  - character_id: INT NOT NULL (FK a characters.id)
  - section_id: INT NOT NULL (FK a board_sections.id)
  - notifications_enabled: BOOLEAN NOT NULL DEFAULT FALSE
  - created_at: DATETIME NOT NULL
  - updated_at: DATETIME NOT NULL

Vincoli:
  - UNIQUE KEY unique_character_section (character_id, section_id) -- Una preferenza per coppia
  - FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE
  - FOREIGN KEY (section_id) REFERENCES board_sections(id) ON DELETE CASCADE

Indici:
  - PRIMARY KEY (id)
  - UNIQUE INDEX idx_unique_character_section (character_id, section_id)
  - INDEX idx_character_id (character_id) -- Per query "preferenze di personaggio X"
  - INDEX idx_section_enabled (section_id, notifications_enabled) -- Per query "chi ha notifiche attive per sezione Y"
```

**Note implementative:**
- Se non esiste un record, si usa il default (false per macrosezioni, eredita dalla macro per sottosezioni)
- Quando una sezione viene eliminata, tutte le preferenze associate vengono eliminate (CASCADE)
- Quando un personaggio viene eliminato, tutte le sue preferenze vengono eliminate (CASCADE)

### Tabella board_user_thread_preferences

Preferenze utente per le notifiche dei thread specifici.

```sql
board_user_thread_preferences:
  - id: INT PRIMARY KEY AUTO_INCREMENT
  - character_id: INT NOT NULL (FK a characters.id)
  - thread_id: INT NOT NULL (FK a board_threads.id)
  - notifications_enabled: BOOLEAN NOT NULL DEFAULT FALSE
  - created_at: DATETIME NOT NULL
  - updated_at: DATETIME NOT NULL

Vincoli:
  - UNIQUE KEY unique_character_thread (character_id, thread_id) -- Una preferenza per coppia
  - FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE
  - FOREIGN KEY (thread_id) REFERENCES board_threads(id) ON DELETE CASCADE

Indici:
  - PRIMARY KEY (id)
  - UNIQUE INDEX idx_unique_character_thread (character_id, thread_id)
  - INDEX idx_character_id (character_id) -- Per query "preferenze di personaggio X"
  - INDEX idx_thread_enabled (thread_id, notifications_enabled) -- Per query "chi ha notifiche attive per thread Y"
```

**Note implementative:**
- Se non esiste un record, si eredita la preferenza dalla sezione parente
- Queste preferenze vengono sovrascritte se le notifiche vengono disabilitate a livello di sezione/macrosezione
- Quando un thread viene eliminato, tutte le preferenze associate vengono eliminate (CASCADE)
- Quando un personaggio viene eliminato, tutte le sue preferenze vengono eliminate (CASCADE)

### Tabella board_message_read_status

Tracking dei messaggi letti/non letti per ogni utente.

```sql
board_message_read_status:
  - id: INT PRIMARY KEY AUTO_INCREMENT
  - character_id: INT NOT NULL (FK a characters.id)
  - message_id: INT NOT NULL (FK a board_messages.id)
  - thread_id: INT NOT NULL (FK a board_threads.id) -- Denormalizzato per performance
  - read_at: DATETIME NOT NULL
  - created_at: DATETIME NOT NULL

Vincoli:
  - UNIQUE KEY unique_character_message (character_id, message_id) -- Un record per coppia
  - FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE
  - FOREIGN KEY (message_id) REFERENCES board_messages(id) ON DELETE CASCADE
  - FOREIGN KEY (thread_id) REFERENCES board_threads(id) ON DELETE CASCADE

Indici:
  - PRIMARY KEY (id)
  - UNIQUE INDEX idx_unique_character_message (character_id, message_id)
  - INDEX idx_character_thread (character_id, thread_id) -- Per query "messaggi letti di thread X da personaggio Y"
  - INDEX idx_thread_character (thread_id, character_id) -- Per conteggi inversi
  - INDEX idx_read_at (read_at DESC) -- Per query "ultimi messaggi letti"
```

**Note implementative:**
- Se NON esiste un record per (character_id, message_id), il messaggio è NON LETTO
- Se esiste il record, il messaggio è LETTO
- `thread_id` è denormalizzato per permettere query efficienti tipo "conta messaggi non letti nel thread X per utente Y"
- Quando un messaggio viene eliminato, tutti i read_status associati vengono eliminati (CASCADE)
- Quando un personaggio viene eliminato, tutti i suoi read_status vengono eliminati (CASCADE)
- Per calcolare unread_count: contare i messaggi del thread che NON hanno un record in questa tabella per il character_id

### Relazioni e Note Generali

**Gerarchia di visibilità:**
```
Macrosezione
  └─> allowed_characters (se vuoto = tutti)
      └─> Sottosezione
          └─> allowed_characters (sottoinsieme della macro)
              └─> Thread
                  └─> allowed_characters (sottoinsieme della sottosezione)
```

**Ereditarietà notifiche:**
```
Macrosezione notifications_enabled
  └─> determina default per nuove Sottosezioni
      └─> determina default per nuovi Thread
```

**Performance considerations:**
- Tutti gli indici compositi sono ottimizzati per le query più frequenti
- `thread_id` è denormalizzato in `board_message_read_status` per evitare JOIN costosi
- `last_message_at` è denormalizzato in `board_threads` per ordinamento rapido
- Gli indici su `status` permettono di ignorare record eliminati senza scansioni complete