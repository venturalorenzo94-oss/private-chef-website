# Gift card

Come funzionano acquisto, consegna e gestione delle gift card. I diagrammi di sequenza sono nei flussi: [carta](flussi/03-gift-card-carta.md), [bonifico / TWINT](flussi/04-gift-card-bonifico.md), [gestione](flussi/05-gestione-gift-card.md).

## In breve

- Chi compra sceglie pacchetto (Essential, Signature, Prestige), numero di persone, città della cena e valuta (€ o CHF). L'importo è sempre ricalcolato sul server: prezzo a persona × persone (`GIFT_CARD_PACKAGE_PRICES` in [`src/lib/gift-cards.ts`](../src/lib/gift-cards.ts)).
- Due modi di pagamento:
  - **Carta** (Stripe Checkout), compare solo se `STRIPE_SECRET_KEY` è impostata in Build. La gift card parte da sola appena Stripe conferma il pagamento.
  - **Bonifico / TWINT**: chi compra riceve via e-mail importo, causale (il codice) e coordinate; la gift card parte quando Marco conferma di aver ricevuto il pagamento.
- La gift card è un PDF con un codice `MR-XXXX-XXXX`, valido 12 mesi, inviato a chi compra (o a chi la riceve) con una copia a Marco.

## Elenco delle gift card

Ogni gift card emessa ha un record su **Netlify Blobs** (archivio `gift-cards`, chiave `voucher/<codice>`), condiviso dai due modi di pagamento. Il record contiene ordine, stato, date ed e-mail già inviate. Codice: [`src/lib/gift-card-vouchers.ts`](../src/lib/gift-card-vouchers.ts).

| Stato | Significato |
| --- | --- |
| `pending` | Ordine con bonifico / TWINT in attesa di pagamento |
| `paid` | Pagata e valida (o scaduta, se oltre la data di scadenza) |
| `redeemed` | Usata: la cena è stata fatta |

Le scritture sono **condizionali** (`onlyIfNew` / `onlyIfMatch` di Netlify Blobs): due richieste contemporanee non si sovrascrivono. Su questo si basa la regola più importante:

> **Ogni e-mail della gift card parte una volta sola.** Prima di inviarla la richiesta la «prenota» nel record, poi la invia e la segna come inviata. Se l'invio fallisce la prenotazione viene tolta e un nuovo tentativo riparte da lì; una prenotazione rimasta a metà (richiesta interrotta) scade dopo 10 minuti.

Per le gift card pagate con carta il collegamento `stripe/<id sessione>` → codice si scrive una volta sola, così gli eventi ripetuti di Stripe ritrovano sempre la stessa gift card. Il codice viene copiato anche nei metadati del pagamento (`voucher_code`), per cercarlo dalla dashboard di Stripe.

In sviluppo, senza Netlify, i record finiscono nella cartella `.gift-card-data/` (ignorata da git).

## Flussi

### Carta (Stripe)

1. Il modulo chiama `startGiftCardCheckout` ([`src/app/actions/gift-card.ts`](../src/app/actions/gift-card.ts)), che crea la Checkout Session con importo e metadati dell'ordine.
2. Stripe chiama il webhook [`/api/stripe/webhook`](../src/app/api/stripe/webhook/route.ts) (`checkout.session.completed` o `checkout.session.async_payment_succeeded`). La firma viene verificata.
3. `fulfillGiftCard` ([`src/lib/gift-card-fulfillment.ts`](../src/lib/gift-card-fulfillment.ts)) crea il record (`paid`), genera il PDF e invia le e-mail. Una risposta diversa da 2xx fa ripetere l'evento a Stripe, senza doppioni.

### Bonifico / TWINT

1. `submitGiftCardOrder` ([`src/app/actions/gift-card-order.ts`](../src/app/actions/gift-card-order.ts)) controlla la trappola anti-bot e il limite giornaliero (3 ordini per IP, 30 in totale), poi crea il record `pending`.
2. Chi compra riceve l'e-mail con i dati di pagamento; Marco riceve il riepilogo con il link alla pagina di gestione (`/it/gestione-gift-card?codice=…`). Il link contiene solo il codice, nessun dato personale.
3. Se l'e-mail a chi compra non parte, il record viene cancellato. Se non parte solo quella a Marco, l'ordine resta valido e compare comunque nella pagina di gestione.

## Pagina di gestione (per Marco)

`/it/gestione-gift-card`, protetta da password (`GIFT_CARD_ADMIN_PASSWORD`). Dopo l'accesso un cookie la ricorda su quel dispositivo per 90 giorni; «Esci da questo dispositivo» lo cancella. Dopo 5 password sbagliate in un'ora da un indirizzo (o 50 in totale) l'accesso si blocca fino all'ora successiva.

Dalla pagina Marco può:

- **cercare un codice** (anche scritto in minuscolo o senza `MR-`), per esempio alla cena;
- **confermare un pagamento** con bonifico / TWINT: «Pagamento ricevuto: invia la gift card»;
- **inviare le e-mail mancanti**, se un invio non era andato a buon fine;
- **segnare una gift card come usata** dopo la cena (con un avviso se è scaduta) e annullare l'operazione se fatta per errore;
- **scaricare il PDF** di una gift card pagata;
- vedere **l'elenco di tutte le gift card**, con quelle in attesa di pagamento in cima.

La pagina esiste solo in italiano (`/en/...` risponde 404), non è indicizzata e non viene mai messa in cache.

## Prezzi in CHF

I prezzi in franchi sono separati da quelli in euro, ma **per ora sono provvisori e uguali** (vedi il commento «DA CONFERMARE» in `src/lib/gift-cards.ts`). Quando Marco li conferma vanno aggiornati in due punti, che un test tiene allineati:

1. `GIFT_CARD_PACKAGE_PRICES` in `src/lib/gift-cards.ts`;
2. `priceChf` dei menù in `servicePage.menus.items` dei dizionari (`it.ts` ed `en.ts`). Quando le due cifre sono diverse la pagina Cena privata mostra entrambe («95 € · 90 CHF»).

## Variabili d'ambiente

Elenco completo e commentato in [`.env.example`](../.env.example).

| Variabile | A cosa serve |
| --- | --- |
| `STRIPE_SECRET_KEY` | Pagamento con carta (senza, la carta compare come «presto disponibile») |
| `STRIPE_WEBHOOK_SECRET` | Verifica della firma del webhook |
| `RESEND_API_KEY`, `GIFT_CARD_EMAIL_FROM` | Invio delle e-mail (in sviluppo, senza chiave, finiscono in `.gift-card-outbox/`) |
| `GIFT_CARD_SECRET` | Firma del cookie di Marco e impronta degli IP nei limiti (≥ 32 caratteri) |
| `GIFT_CARD_ADMIN_PASSWORD` | Password della pagina di gestione |
| `GIFT_CARD_IBAN`, `GIFT_CARD_IBAN_HOLDER`, `GIFT_CARD_TWINT` | Coordinate mostrate a chi paga con bonifico / TWINT (facoltative) |
