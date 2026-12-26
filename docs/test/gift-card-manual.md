# gift-card-manual.test.ts

**File:** [`tests/unit/gift-card-manual.test.ts`](../../tests/unit/gift-card-manual.test.ts) · **Moduli testati:** [`src/lib/gift-card-manual.ts`](../../src/lib/gift-card-manual.ts), [`src/lib/gift-card-admin-auth.ts`](../../src/lib/gift-card-admin-auth.ts)

## Scopo

Verifica la parte degli ordini pagati con bonifico o TWINT: le e-mail con i dati di pagamento, la notifica a Marco, i link alla pagina di gestione e l'accesso di Marco con password e cookie. Le variabili d'ambiente vengono simulate con `vi.stubEnv` e ripristinate dopo ogni caso.

## Casi

### Segreto e link della pagina di gestione

| Caso | Cosa verifica |
| --- | --- |
| richiede un segreto di almeno 32 caratteri | Con `GIFT_CARD_SECRET` troppo corto `orderSecret()` restituisce `null` (le funzioni che lo usano si disattivano invece di essere poco sicure) |
| i link portano solo il codice, senza dati personali | `/it/gestione-gift-card?codice=MR-ABCD-EFGH`, la pagina senza codice e `/api/gift-card/pdf?codice=…`: nei link (che finiscono nelle e-mail e nei log) non c'è nessun nome o indirizzo |

### Accesso di Marco

| Caso | Cosa verifica |
| --- | --- |
| controlla password e cookie | Password giusta e sbagliata; il cookie è valido solo se creato con la password e il segreto attuali: cambiando l'una o l'altro tutte le sessioni aperte decadono; senza cookie non si entra |
| senza password configurata nessuno entra | Se `GIFT_CARD_ADMIN_PASSWORD` è vuota non vale nemmeno la password vuota |

### Testi degli ordini manuali

| Caso | Cosa verifica |
| --- | --- |
| e-mail con i dati per il bonifico e la causale | All'acquirente: oggetto con il codice, importo «390 €», causale uguale al codice, IBAN e numero TWINT |
| senza coordinate configurate dice che Marco invierà i dati | Senza IBAN e TWINT l'e-mail dice «Marco ti scriverà a breve»; con solo l'intestatario le righe di pagamento sono 2 |
| notifica a Marco con il riepilogo e il link alla pagina di gestione | L'e-mail a Marco ha il codice nell'oggetto, il link per confermare il pagamento, il pacchetto e il messaggio |

## Dati usati

Ordine Signature per 3 persone a Como (390 €), codice `MR-ABCD-EFGH`, IBAN e TWINT di prova, segreto di prova di 40 caratteri.

## Perché è importante

La pagina di gestione permette di confermare pagamenti e di segnare gift card come usate: l'accesso deve restare chiuso per default. Le e-mail del bonifico sono l'unico modo in cui chi compra sa quanto e come pagare. Vedi i flussi [bonifico](../flussi/04-gift-card-bonifico.md) e [gestione](../flussi/05-gestione-gift-card.md).
