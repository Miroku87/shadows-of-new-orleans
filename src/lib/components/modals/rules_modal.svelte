<script lang="ts">
    import { Button, ModalBody, ModalFooter, ModalHeader } from "@sveltestrap/sveltestrap";
    import type { ModalContext } from "$lib/types/view";

    interface Props {
        modal_context: ModalContext<void>;
    }

    const { modal_context }: Props = $props();

    /** Closes the modal */
    const handleClose = () => {
        modal_context.reject();
    };
</script>

<ModalHeader toggle={handleClose}>Regolamento</ModalHeader>

<ModalBody>
    <div class="rules-content">
        <h4>Regole generali</h4>

        <p>
            Il Play by Chat è un ambiente che permette agli utenti di descrivere, a turno, le azioni
            dei propri personaggi così da creare trame e costruire rapporti interpersonali.
        </p>

        <p>
            Di seguito alcune semplici regole generali per una corretta convivenza fra le persone:
        </p>

        <ul>
            <li>
                Shadows of New Orleans (SoNO per gli amici) è un gioco di ruolo by chat (gdr bychat)
                creato per un pubblico maturo. Per tale motivo l'iscrizione è permessa solo a chi
                abbia compiuto almeno 18 anni d'età.
            </li>
            <li>
                Il prestavolto deve essere scelto fra personaggi pubblici esistenti, non foto
                personali.
            </li>
            <li>
                È vietato iscrivere il personaggio con nomi che fanno riferimento a
                persone/personaggi/accadimenti che esistono nel mondo reale, nomi offensivi o che
                possono ledere alla sensibilità dei giocatori. Lo staff si riserva il diritto di
                chiedere il cambio del nome o del cognome in caso di problematiche.
            </li>
            <li>
                La gestione ha accesso a tutto il materiale presente nella land. Può quindi
                visionare, fra le altre cose, messaggi privati e giocate. Questo per permettere allo
                staff di intervenire su dati oggettivi. Si chiede quindi ai giocatori di usare i
                canali di land così da permettere un intervento tempestivo quando necessario.
            </li>
            <li>
                La gestione non è responsabile di quanto avviene al di fuori dei canali della land.
            </li>
            <li>
                All'interno della land non è consentita la condivisione, in qualsiasi modo, di
                materiale pornografico in qualsiasi forma (immagini, link, video). Lo staff si
                riserva di bannare chiunque posti contenuti espliciti.
            </li>
            <li>
                SoNO è una land inclusiva. Non sono ammessi comportamenti razzisti né offensivi
                verso il prossimo nelle sezioni offgame. Nelle sezioni ongame, si richiede agli
                utenti di fare attenzione al contenuto di ogni azione e messaggio, così da non
                andare a ledere al divertimento personale degli altri giocatori. Se un comportamento
                dà fastidio a un utente, è pregato di segnalarlo al giocatore con cui si sta
                rapportando. In caso di comportamenti reiterati, lo staff si riserva di bannare il
                giocatore scorretto.
            </li>
            <li>
                Nessuna forma di cyber bullismo verrà tollerata, portando a un allontanamento dalla
                piattaforma.
            </li>
            <li>
                Si chiede ai giocatori di non sfruttare i bug presenti nella land ma di avvisare lo
                staff in modo da poterli gestire.
            </li>
            <li>
                Lo spam di azioni in chat per il guadagno dei punti porta a un primo dimezzamento
                dei punti. Al secondo avviso scatta l'allontanamento dalla land.
            </li>
        </ul>

        <p>
            Se un personaggio non è presente in una determinata giocata (con azioni quindi visibili
            a tutti i presenti) allora non può sapere cosa stia succedendo a meno di essere avvisato
            tramite azioni di gioco che devono essere indicate. Per esempio, se Tizio e Caio stanno
            discutendo e Tizio vuole essere aiutato da Ponzio può mandare un messaggio, indicando
            però in azione l'invio del messaggio.
        </p>

        <p>
            L'ingresso di una terza persona avvisata è da considerarsi sulla coerenza delle
            tempistiche di gioco e soprattutto in comune accordo con tutte le parti in causa.
        </p>

        <p>
            <strong>Qualsiasi forma di metagame non verrà tollerata e verrà sanzionata</strong>
            . A fronte di questo, è caldamente sconsigliato mettersi in backchat e leggere le
            giocate altrui. Viene permesso entro una settimana dall'approvazione del background per
            prendere confidenza con la land, previa approvazione di tutti i giocatori presenti in
            chat in quel momento.
        </p>

        <p>
            Le sanzioni possono andare dalla decurtazione dei PX al ban, temporaneo o definitivo. Le
            decisioni sulle sanzioni sono prese dai Gestori.
        </p>
    </div>
</ModalBody>

<ModalFooter>
    <Button color="secondary" onclick={handleClose}>Chiudi</Button>
</ModalFooter>

<style>
    .rules-content {
        max-height: 70dvh;
        overflow-y: auto;
    }

    .rules-content h4 {
        margin-bottom: 1rem;
    }

    .rules-content ul {
        padding-left: 1.5rem;
    }

    .rules-content li {
        margin-bottom: 0.75rem;
    }

    .rules-content p {
        margin-bottom: 0.75rem;
    }
</style>
