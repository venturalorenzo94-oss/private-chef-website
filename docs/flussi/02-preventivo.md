# 2. Richiesta di preventivo

Il modulo del preventivo ([`QuoteForm.tsx`](../../src/components/quote/QuoteForm.tsx)) non invia nulla a un server: valida i campi nel browser, compone un messaggio discorsivo e apre WhatsApp (o il programma di posta) con il testo già scritto. Marco riceve la richiesta direttamente in chat.

## Sequenza

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  autonumber
  actor V as Visitatore
  participant F as QuoteForm (browser)
  participant A as VenueAutocomplete
  participant PH as Photon (komoot)
  participant W as WhatsApp / posta

  V->>F: apre /it/preventivo?servizio=cena-privata
  F-->>V: tipologia «Cena privata» già selezionata
  V->>A: scrive l'indirizzo (almeno 3 caratteri)
  A->>PH: GET /api?q=…&limit=6&lat/lon=Chiasso (dopo una breve pausa)
  PH-->>A: risultati GeoJSON
  A-->>V: suggerimenti (parsePhotonResponse)
  V->>A: sceglie un suggerimento
  A-->>V: distanza da Chiasso, avviso oltre 40 km
  V->>F: «Invia richiesta su WhatsApp»
  F->>F: invalidQuoteFields(): campi obbligatori
  alt campi mancanti o non validi
    F-->>V: campi evidenziati, focus sul primo errore
  else tutto valido
    F->>F: composeQuoteMessage(): testo discorsivo
    F->>W: window.open("https://wa.me/<numero>?text=…")
    F-->>V: «Grazie… riceverai una risposta entro 24h»
  end
```

Con il pulsante «Invia la richiesta per e-mail» lo stesso messaggio si apre in un `mailto:` all'indirizzo di Marco.

### Cosa viene controllato

[`src/lib/quote-form.ts`](../../src/lib/quote-form.ts): nome, cognome, e-mail, data (e data di fine per più giorni), numero di invitati e consenso privacy sono sempre obbligatori. Indirizzo, formula e budget dipendono dalla tipologia: per esempio la formula serve solo per la cena privata e il budget per tutto il resto. Gli errori sono riportati nell'ordine del modulo.

### Il messaggio

[`src/lib/quote-message.ts`](../../src/lib/quote-message.ts) trasforma le scelte in frasi nella lingua della pagina. Esempio reale generato dal modulo compilato qui sotto:

```text
Ciao Marco! Sono Giulia Bianchi e vorrei un preventivo per una cena privata sabato 12 giugno 2027, per circa 8 persone.

L’evento sarà presso Lugano.

Come formula mi interessa il menù 6 portate (130 € / CHF a persona). Per il menù mi piacerebbe una proposta di mare. Da segnalare per allergie e intolleranze: Un ospite celiaco.

Puoi ricontattarmi a giulia@example.com o al +39 333 123 4567. Grazie e a presto!
```

## In pratica

WhatsApp si apre in una nuova scheda con il messaggio già scritto; il modulo resta compilato e sotto il pulsante compare il ringraziamento.
