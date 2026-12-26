# 3. Gift card pagata con carta (Stripe)

Chi compra sceglie la gift card sul sito e paga sulla pagina di Stripe Checkout. Quando Stripe conferma il pagamento chiama il webhook del sito, che registra la gift card, genera il PDF e invia le e-mail.

> Il pagamento con carta compare solo se `STRIPE_SECRET_KEY` è impostata in build; altrimenti l'opzione «Carta» è visibile ma segnata «Presto disponibile» e si paga con bonifico / TWINT ([flusso 4](04-gift-card-bonifico.md)). Le schermate qui sotto sono state fatte senza chiavi Stripe, quindi la pagina di Stripe non compare.

## Sequenza

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  autonumber
  actor C as Chi compra
  participant P as GiftCardPicker (browser)
  participant SA as submitGiftCardOrder<br/>→ startGiftCardCheckout
  participant ST as Stripe
  participant WH as /api/stripe/webhook
  participant F as fulfillGiftCard
  participant DB as Netlify Blobs
  participant RS as Resend

  C->>P: pacchetto, persone, città, dati, «Carta»
  P->>SA: invio del modulo (server action)
  SA->>SA: isLikelyBot(), parseGiftCardOrder()<br/>importo = prezzo a persona × persone
  SA->>ST: checkout.sessions.create(importo, metadati dell'ordine)
  ST-->>SA: URL della pagina di pagamento
  SA-->>C: redirect a Stripe Checkout
  C->>ST: paga (carta, Apple Pay, Google Pay)
  ST-->>C: redirect a /it/gift-card?acquisto=ok
  Note over C: «Grazie, pagamento ricevuto!»

  ST->>WH: POST checkout.session.completed (firmato)
  WH->>WH: verifica della firma (STRIPE_WEBHOOK_SECRET)
  WH->>F: sessione pagata
  F->>DB: create stripe/<sessione> → codice (solo se nuovo)
  F->>DB: create voucher/<codice> (status: paid)
  F->>ST: copia il codice nei metadati del pagamento
  F->>F: PDF della gift card (pdf-lib)
  loop per ogni e-mail: chi riceve (se richiesto), chi compra, Marco
    F->>DB: prenota l'invio (scrittura condizionale)
    F->>RS: invia l'e-mail con il PDF
    F->>DB: segna l'e-mail come inviata
  end
  WH-->>ST: 200 { result: "sent" }
```

### Se qualcosa va storto

- **Firma non valida**: risposta 400, nessuna consegna.
- **Errore durante la consegna** (es. Resend non risponde): risposta 500 e Stripe ripete l'evento, per un massimo di 3 giorni. Il nuovo tentativo ritrova la stessa gift card e invia solo le e-mail mancanti.
- **Eventi doppi o contemporanei**: il collegamento sessione → codice si scrive una volta sola, e ogni e-mail viene «prenotata» prima dell'invio, quindi nessuna parte due volte.
- **Metodi di pagamento differiti**: `checkout.session.completed` arriva con pagamento non ancora riuscito e viene ignorato; la consegna parte con `checkout.session.async_payment_succeeded`.
- **E-mail mancanti**: Marco può inviarle anche dalla [pagina di gestione](05-gestione-gift-card.md) («Invia le e-mail mancanti»).

Codice: [`gift-card.ts`](../../src/app/actions/gift-card.ts) (sessione di pagamento), [`route.ts`](../../src/app/api/stripe/webhook/route.ts) (webhook), [`gift-card-fulfillment.ts`](../../src/lib/gift-card-fulfillment.ts) (consegna), [`gift-card-vouchers.ts`](../../src/lib/gift-card-vouchers.ts) (elenco e invii una sola volta).

## In pratica

Accanto al modulo, l'anteprima della gift card si aggiorna mentre si compila. Il totale è il prezzo a persona del pacchetto per il numero di persone.

Le e-mail che partono dopo il pagamento sono le stesse del [flusso con bonifico](04-gift-card-bonifico.md#in-pratica), con il PDF allegato; nella copia per Marco il riferimento è l'id del pagamento Stripe.
