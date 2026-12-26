# 5. Gestione delle gift card (Marco)

La pagina [`/it/gestione-gift-card`](../../src/app/[lang]/gestione-gift-card/page.tsx) è riservata a Marco. Da qui cerca un codice (per esempio alla cena), conferma i pagamenti con bonifico / TWINT, invia le e-mail mancanti, segna le gift card usate e scarica i PDF. Esiste solo in italiano, non è indicizzata e non viene mai messa in cache.

## Accesso

La password (`GIFT_CARD_ADMIN_PASSWORD`) si inserisce una volta per dispositivo: un cookie firmato con `GIFT_CARD_SECRET` la ricorda per 90 giorni. Il cookie non contiene la password, e cambiare password o segreto disconnette tutti i dispositivi.

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  autonumber
  actor M as Marco
  participant PG as Pagina di gestione
  participant A as adminLogin (server action)
  participant L as Contatori (Netlify Blobs)

  M->>PG: GET /it/gestione-gift-card?codice=MR-…
  PG->>PG: cookie valido? (isAdminCookie)
  PG-->>M: no → modulo della password
  M->>A: password
  A->>L: troppi errori da questo IP (5/ora) o in totale (50/ora)?
  alt bloccato
    A-->>M: «Troppi tentativi… riprova tra un'ora»
  else password sbagliata
    A->>L: conta l'errore
    A-->>M: «Password errata.»
  else password giusta
    A-->>M: Set-Cookie gift_card_admin (httpOnly, 90 giorni)
    PG-->>M: pagina ricaricata con scheda ed elenco
  end
```

## Conferma di un pagamento

Ogni e-mail della gift card parte **una volta sola**: premere di nuovo il pulsante, riaprire il link o due richieste contemporanee non la ripetono. Se un invio fallisce, premendo di nuovo si riprende dalle e-mail mancanti.

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  autonumber
  actor M as Marco
  participant PG as Pagina di gestione
  participant A as confirmGiftCardPayment
  participant DB as Elenco gift card (Netlify Blobs)
  participant RS as Resend

  M->>PG: «Pagamento ricevuto: invia la gift card» + conferma
  PG->>A: codice (server action)
  A->>A: cookie di Marco valido?
  A->>DB: pending → paid (scrittura condizionale)
  A->>A: PDF ed e-mail (buildGiftCardEmails)
  loop chi riceve (se richiesto), chi compra, Marco
    A->>DB: e-mail già inviata o in corso?
    alt sì
      A->>A: salta
    else no
      A->>DB: prenota l'invio («sending:…», solo se il record non è cambiato)
      A->>RS: invia l'e-mail con il PDF
      alt invio riuscito
        A->>DB: segna «inviata il …»
      else errore
        A->>DB: toglie la prenotazione
        A-->>PG: «Operazione non riuscita»
      end
    end
  end
  A->>PG: refresh()
  PG-->>M: stato «Pagata, valida» con le date di invio
```

## Gift card usata e PDF

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  autonumber
  actor M as Marco
  participant PG as Pagina di gestione
  participant A as redeemGiftCard / unredeemGiftCard
  participant PDF as /api/gift-card/pdf
  participant DB as Elenco gift card

  M->>PG: cerca il codice letto dal cliente (anche minuscolo o senza «MR-»)
  PG->>DB: get voucher/<codice>
  PG-->>M: stato, dati dell'ordine, e-mail inviate, azioni
  M->>A: «Segna come usata» + conferma (avviso se scaduta)
  A->>DB: paid → redeemed
  A-->>M: «Usata il …» e pulsante «Annulla "usata"»
  M->>PDF: «Scarica PDF»
  PDF->>PDF: cookie di Marco valido? gift card pagata?
  PDF->>DB: get voucher/<codice>
  PDF-->>M: gift-card-MR-….pdf (Cache-Control: private, no-store)
```

| Stato | Cosa mostra la scheda | Azioni |
| --- | --- | --- |
| In attesa di pagamento | Dati dell'ordine | Pagamento ricevuto |
| Pagata, valida | Date di pagamento e di invio delle e-mail | Segna come usata, Scarica PDF, Invia le e-mail mancanti (se ce ne sono) |
| Pagata, ma scaduta | Come sopra | Come sopra, con un avviso prima di segnarla usata |
| Usata | Data di utilizzo | Annulla «usata», Scarica PDF |

Codice: [`gift-card-admin.ts`](../../src/app/actions/gift-card-admin.ts) (azioni), [`AdminForms.tsx`](../../src/components/gift-card/AdminForms.tsx) (moduli), [`gift-card-admin-auth.ts`](../../src/lib/gift-card-admin-auth.ts) (password e cookie), [`pdf/route.ts`](../../src/app/api/gift-card/pdf/route.ts) (PDF).
