# gift-card-vouchers.test.ts

**File:** [`tests/unit/gift-card-vouchers.test.ts`](../../tests/unit/gift-card-vouchers.test.ts) · **Moduli testati:** [`src/lib/gift-card-vouchers.ts`](../../src/lib/gift-card-vouchers.ts), [`src/lib/json-store.ts`](../../src/lib/json-store.ts)

## Scopo

Verifica l'elenco delle gift card, cioè la «fonte di verità» su ogni codice emesso: lo stato (in attesa → pagata → usata), le scritture concorrenti sull'archivio e la regola più importante del sistema: **ogni e-mail parte una volta sola**, anche se Stripe ripete un evento o Marco preme due volte un pulsante.

## Casi

### Archivi JSON con scritture condizionali

| Caso | Cosa verifica |
| --- | --- |
| create non sovrascrive, replace solo con l'etag dell'ultima lettura | Con l'archivio in memoria **e** con quello su file (cartella temporanea): `create` su una chiave già esistente restituisce `null`; `replace` con un etag vecchio viene rifiutato e il valore resta quello giusto; `list('voucher/')` non restituisce le chiavi `stripe/…`; `delete` cancella |

L'archivio su Netlify Blobs non è testato qui (richiede la rete), ma offre le stesse garanzie con `onlyIfNew` / `onlyIfMatch`.

### Elenco delle gift card

| Caso | Cosa verifica |
| --- | --- |
| ordine con bonifico: in attesa, poi pagata, usata e di nuovo valida | Il ciclo di vita completo: nuovo record `pending` / `transfer` con scadenza a 12 mesi e codice `MR-XXXX-XXXX`; «pagata» una sola volta (la seconda non cambia la data di pagamento); «usata» e annullamento che torna a `paid` togliendo `redeemedAt` |
| una gift card in attesa non si può segnare come usata | Non si può usare una gift card non ancora pagata; un codice inesistente restituisce `null` |
| con un codice già usato ne genera un altro | Con un generatore finto che produce due volte `MR-AAAA-AAAA`, il secondo ordine riceve un codice diverso: nessuna sovrascrittura |
| una sessione Stripe ha sempre la stessa gift card, anche con eventi contemporanei | Due chiamate in parallelo per `cs_1` creano un solo record con lo stesso codice; una sessione diversa ha un codice diverso |
| elenca dalle più recenti | `listVouchers` ordina per data di creazione decrescente (la tabella della pagina di gestione) |
| modifiche contemporanee non si perdono | Due aggiornamenti in parallelo dello stesso record vengono applicati entrambi (riprova automatica con etag) |
| scadenza | `isVoucherExpired` è falso il giorno prima della scadenza e vero dopo |

### Invio delle e-mail una volta sola

| Caso | Cosa verifica |
| --- | --- |
| ogni e-mail parte una volta, anche premendo di nuovo o in contemporanea | Due invii in parallelo mandano in tutto 2 e-mail (acquirente e Marco), non 4; un terzo invio non manda nulla; `allEmailsSent` diventa vero |
| se un invio fallisce, il tentativo dopo riprende da quella e-mail | Se Resend fallisce sull'e-mail a Marco, quella dell'acquirente resta segnata come inviata e il tentativo successivo manda solo quella di Marco |
| un invio rimasto «in corso» (richiesta interrotta) si riprende dopo il timeout | Un'e-mail segnata `sending:<data>` non viene ripresa dopo 1 minuto (potrebbe essere ancora in corso), ma sì dopo `SENDING_TIMEOUT_MS` (10 minuti) |
| con la consegna a chi riceve serve anche quella e-mail | Se la gift card va al destinatario, senza la sua e-mail l'ordine non risulta consegnato |

### Codice digitato da Marco

| Caso | Cosa verifica |
| --- | --- |
| maiuscolo, senza spazi, con o senza prefisso e trattini | `' mr-abcd-efgh '`, `'abcdefgh'` e `'ABCD EFGH'` diventano tutti `MR-ABCD-EFGH`; un testo che non è un codice resta in maiuscolo così com'è |

## Dati usati

Un ordine Signature per 2 persone a Lugano in CHF, data fissa 20 dicembre 2026, e-mail finte e una funzione `send` simulata con `vi.fn` per contare gli invii.

## Perché è importante

Sono le garanzie su cui si basano sia il webhook di Stripe (che può arrivare più volte) sia i pulsanti di Marco nella pagina di gestione. Vedi i flussi [gift card con carta](../flussi/03-gift-card-carta.md) e [gestione](../flussi/05-gestione-gift-card.md).
