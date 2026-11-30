# Note di Sviluppo: Messaggi

# Componente messaggi principale

- la messaggistica è divisa in due: messaggi IN GIOCO e messaggi FUORI GIOCO  
- la divisione deve essere BEN CHIARA sia con icone e anche con colori separati (magari con due tab distinti? Fammi delle proposte)  
- la prima cosa visibile è la lista dei messaggi ricevuti (IN GIOCO o FUORI GIOCO deve essere configurabile in src/config/[messaging.ts](http://messaging.ts))  
  - la lista deve contenere solo le conversazioni di cui l'utente loggato è partecipante  
  - la lista deve essere una datatable con le seguenti colonne:   
    - checkbox per la selezione  
    - pallino colorato nel caso il messaggio sia nello stato "non letto" per il personaggio loggato (ogni personaggio avrà uno status di lettura personale)  
    - partecipanti della conversazione (elidere in caso il testo sia troppo lungo. Lunghezza configurabile in src/config/[messaging.ts](http://messaging.ts))  
    - oggetto  
      - cliccando sull'oggetto la visuale cambia e si vedrà la conversazione  
      - in grassetto in caso di messaggio non letto  
    - data e orario di arrivo ultimo messaggio  
    - azioni (segna come letto/non letto, elimina)  
      - eliminare un messaggio vuol dire togliere dai partecipanti della conversazione l'utente loggato  
  - la datatable deve avere un campo di ricerca che cercherà la stringa inserita nei messaggi o nei partecipanti alle conversazione  
  - la colonna "data e ora" dovrà essere cliccabile per cambiare l'ordinamento dei messaggi  
- pulsante "nuovo messaggio IN/FUORI GIOCO" (in base alla tab selezionata)

# Componente Conversazione

- riutilizzabile sia per i messaggi IN GIOCO sia per i messaggi FUORI GIOCO   
- stile molto simile ai gruppi di whatsapp:  
  - baloon a destra per i messaggi scritti dall'utente  
  - per gli altri utenti baloon a sinistra  
  - messaggi nuovi in basso  
  - campo di testo per rispondere in basso sotto al messaggio più recente  
  - ogni baloon dei messaggi degli altri avrà un pulsantino che apre un menù  
    - tasto per rispondere al messaggio specifico  
    - tasto per segnalare il messaggio

# Componente Form di scrittura

- campo di inserimento dei mittenti  
  - possibilità di aggiungere più di un mittente  
  - autocomplete con i nomi degli utenti che però dovranno trasportare l'informazione dell'ID utente  
- campo di inserimento dell'oggetto  
- campo inserimento messaggio  
- menù a tendina con la scelta se mandare il messaggio IN o FUORI GIOCO (il valore di default sarà in base a dove è stato cliccato il pulsante "scrivi nuovo messaggio")  
- pulsante invia  
  - chiara dicitura che si sta inviando un messaggio IN o FUORI GIOCO

# Accessibilità Messaggi

- pulsante "Messaggi" nel menu principale di sinistra apre un modale con il componente messaggi principale alla schermata con la lista messaggi  
- nella lista personaggi, il pulsante con il fumetto nella colonna azioni deve aprire il modal dei messaggi alla schermata con il form di scrittura.   
  - Il tipo di messaggio di default deve essere configurabile in src/config/[messaging.ts](http://messaging.ts)  
  - il destinatario del messaggio deve essere già impostato con il nome+id del personaggio a cui apparteneva la riga della datatable della lista personaggi  
- nella scheda di un personaggio, il pulsante "invia messaggio" deve aprire il modal dei messaggi alla schermata con il form di scrittura.   
  - Il tipo di messaggio di default deve essere configurabile in src/config/[messaging.ts](http://messaging.ts)  
  - il destinatario del messaggio deve essere già impostato con il nome+id del personaggio a cui apparteneva la scheda

# Backend e Database

- progetta lo schema delle tabelle della messaggistica in base alle informazioni qui sopra e presentami il progetto per approvazione  
- progetta l'api in base alle informazioni qui sopra e presentami il progetto per approvazione