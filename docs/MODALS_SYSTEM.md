# Modal System con Promise-based Data Return

Sistema di gestione modal che permette ai modal di ritornare dati tramite Promise.

## Uso Base

### Aprire un modal semplice

```typescript
import { modalsManager } from '$lib/managers/modals_manager.svelte';

// Apri un modal senza aspettare dati di ritorno
modalsManager.openModal('character_sheet', 'lg', {
    character_id: 123
});
```

### Modal di conferma (con ritorno dati)

```typescript
try {
    const confirmed = await modalsManager.openModal<boolean>(
        'confirmation',
        'sm',
        {
            message: 'Sei sicuro di voler eliminare questo personaggio?',
            title: 'Conferma eliminazione',
            confirm_text: 'Elimina',
            cancel_text: 'Annulla'
        }
    );

    if (confirmed) {
        // Utente ha confermato
        await deleteCharacter(character_id);
    }
} catch {
    // Utente ha annullato o chiuso il modal
    console.log('Operazione annullata');
}
```

### Modal con form (con ritorno dati complessi)

```typescript
interface UserFormData {
    name: string;
    email: string;
    age: number;
}

try {
    const form_data = await modalsManager.openModal<UserFormData>(
        'user_form',
        'md',
        {
            initial_values: {
                name: '',
                email: '',
                age: 18
            }
        }
    );

    console.log('Dati inseriti:', form_data);
    await saveUser(form_data);
} catch {
    console.log('Form annullato');
}
```

## Creare un nuovo modal component

### 1. Creare il componente

```svelte
<!-- src/lib/components/modals/my_modal.svelte -->
<script lang="ts">
    import { Button, ModalHeader, ModalBody, ModalFooter } from '@sveltestrap/sveltestrap';
    import type { ModalContext } from '$lib/types/view';

    interface MyModalData {
        field1: string;
        field2: number;
    }

    interface Props {
        modal_context: ModalContext<MyModalData>;
        initial_value?: string;
    }

    const { modal_context, initial_value = '' }: Props = $props();

    let field1 = $state(initial_value);
    let field2 = $state(0);

    const handleSubmit = () => {
        // Valida i dati
        if (!field1) {
            alert('Campo richiesto');
            return;
        }

        // Risolvi la promise con i dati
        modal_context.resolve({
            field1,
            field2
        });
    };

    const handleCancel = () => {
        // Rigetta la promise
        modal_context.reject();
    };
</script>

<ModalHeader toggle={handleCancel}>Il mio Form</ModalHeader>
<ModalBody>
    <input bind:value={field1} placeholder="Campo 1" />
    <input bind:value={field2} type="number" placeholder="Campo 2" />
</ModalBody>
<ModalFooter>
    <Button color="secondary" onclick={handleCancel}>Annulla</Button>
    <Button color="primary" onclick={handleSubmit}>Salva</Button>
</ModalFooter>
```

### 2. Registrare il componente

Modifica `src/lib/managers/modals_manager.svelte.ts`:

```typescript
const COMPONENTS_REGISTRY: Partial<Record<ModalElement, ModalRegistration>> = {
    // ... altri modal
    'my_modal': {
        loader: () => import('$components/modals/my_modal.svelte').then(m => m.default),
        has_custom_body: true  // Il componente gestisce Header, Body e Footer
    },
}
```

**Nota**: Imposta `has_custom_body: true` solo se il tuo componente include `<ModalHeader>`, `<ModalBody>` e `<ModalFooter>` al suo interno. Se ometti questo campo (o lo imposti a `false`), il modal manager avvolgerà automaticamente il tuo componente con questi elementi e aggiungerà un bottone "Chiudi" di default.

### 3. Aggiungere il tipo

Modifica `src/lib/types/view.ts`:

```typescript
export type ModalElement =
    | "character_sheet"
    | "characters_list"
    | "board"
    | "settings"
    | "confirmation"
    | "my_modal"; // Aggiungi qui
```

### 4. Usare il modal

```typescript
try {
    const result = await modalsManager.openModal<MyModalData>(
        'my_modal',
        'md',
        { initial_value: 'test' }
    );
    console.log('Risultato:', result);
} catch {
    console.log('Annullato');
}
```

## Note importanti

1. **Custom Body nella registrazione**: La proprietà `has_custom_body` viene definita una sola volta nel `COMPONENTS_REGISTRY` quando registri il componente. Questo indica se il componente gestisce internamente `<ModalHeader>`, `<ModalBody>` e `<ModalFooter>` (come `confirmation_modal.svelte`) o se preferisce che il modal manager li aggiunga automaticamente attorno al componente.

2. **Chiusura esterna**: Se l'utente chiude il modal cliccando sulla X o sul backdrop, la promise viene automaticamente rigettata.

3. **Type Safety**: Usa i generics TypeScript per specificare il tipo di dati che il modal ritornerà: `openModal<T>()`.

4. **Promise rejection**: Quando catchi l'errore, non ci sono dati (è `undefined`). La rejection indica semplicemente che il modal è stato chiuso senza submit.

5. **Modal multipli**: Puoi avere più modal aperti contemporaneamente, ognuno con la propria promise indipendente.

## Esempio completo di registrazione

```typescript
// In src/lib/managers/modals_manager.svelte.ts

const COMPONENTS_REGISTRY: Partial<Record<ModalElement, ModalRegistration>> = {
    // Modal standard - il manager aggiunge Header, Body, Footer automaticamente
    'character_sheet': {
        loader: () => import('$components/character_sheet/character_sheet.svelte').then(m => m.default)
        // has_custom_body non specificato = false (default)
    },

    // Modal custom - gestisce Header, Body, Footer internamente
    'confirmation': {
        loader: () => import('$components/modals/confirmation_modal.svelte').then(m => m.default),
        has_custom_body: true
    },
}
```
