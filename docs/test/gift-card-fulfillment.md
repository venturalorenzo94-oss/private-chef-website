# gift-card-fulfillment.test.ts

**File:** [`tests/unit/gift-card-fulfillment.test.ts`](../../tests/unit/gift-card-fulfillment.test.ts) · **Moduli testati:** [`src/lib/gift-card-fulfillment.ts`](../../src/lib/gift-card-fulfillment.ts), [`src/lib/gift-card-pdf.ts`](../../src/lib/gift-card-pdf.ts)

## Scopo

Verifica cosa succede dopo un pagamento con carta: dalla sessione di Stripe Checkout si crea la gift card, si genera il PDF e si inviano le e-mail. Stripe, Resend e l'archivio sono sostituiti da versioni finte (`fakeDeps`): le e-mail finiscono in un array, i codici copiati su Stripe in un oggetto.

## Casi

### `fulfillGiftCard`

| Caso | Cosa verifica |
| --- | --- |
| invia la gift card a chi compra e la notifica a Marco | Risultato `sent`; record `paid` / `stripe` con riferimento alla sessione e scadenza a 12 mesi; codice copiato sul pagamento Stripe; 2 e-mail (acquirente, poi Marco) con riepilogo «Cena per 3 persone · Essential · Casa a Como · 285 €», codice, PDF allegato `gift-card-<codice>.pdf` e dettagli per Marco |
| consegna al destinatario: tre e-mail, importo nella valuta della sessione | Con `deliverTo: 'recipient'` partono 3 e-mail (destinatario, acquirente, Marco), oggetto in inglese se l'ordine è in inglese, importo in CHF |
| è idempotente: un evento ripetuto non reinvia nulla | Lo stesso evento ricevuto due volte → la seconda volta `already-sent`, sempre 2 e-mail in totale |
| due eventi contemporanei: una sola gift card, ogni e-mail una volta | Due consegne in parallelo producono un solo record e una sola e-mail per destinatario |
| dopo un errore riprova solo le e-mail mancanti, con lo stesso codice | Se l'e-mail a Marco fallisce la funzione lancia l'errore (così il webhook risponde 500 e Stripe riprova); al tentativo dopo parte solo l'e-mail mancante e il codice non cambia |
| la consegna prosegue anche se il codice non si copia su Stripe | Un errore nel copiare il codice sul pagamento viene solo registrato nel log: le e-mail partono comunque |
| ignora pagamenti non completati e sessioni che non sono gift card | `unpaid` → `not-paid`; metadati vuoti → `not-a-gift-card`; nessuna e-mail |

### PDF

| Caso | Cosa verifica |
| --- | --- |
| `createVoucherPdf`: genera un PDF anche con caratteri non stampabili | Nomi in cirillico, emoji e messaggi lunghi non bloccano la generazione: il risultato inizia con `%PDF-` |
| `buildVoucherPdf`: prima la grafica del pacchetto, poi la pagina con i dettagli | Con un pacchetto il PDF ha 2 pagine e la prima ha le proporzioni della grafica (945×623) su larghezza A5 (595 pt); per gli ordini senza pacchetto (precedenti) c'è solo la pagina disegnata |

## Dati usati

Un ordine Essential per 3 persone a Como in euro (285 €) con messaggio «Buon compleanno! 🎉», sessione `cs_test_123` / `pi_test_123`, data fissa 19 novembre 2026.

## Perché è importante

È il cuore del pagamento con carta: chi paga deve ricevere la gift card esattamente una volta, anche se Stripe ripete l'evento o Resend ha un problema temporaneo. Vedi il flusso [gift card con carta](../flussi/03-gift-card-carta.md).
