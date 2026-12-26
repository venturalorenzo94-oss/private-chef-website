# gift-cards.test.ts

**File:** [`tests/unit/gift-cards.test.ts`](../../tests/unit/gift-cards.test.ts) · **Modulo testato:** [`src/lib/gift-cards.ts`](../../src/lib/gift-cards.ts)

## Scopo

Verifica l'ordine di una gift card così come arriva dal modulo: validazione dei campi, calcolo dell'importo dal pacchetto e dal numero di persone, controllo della distanza, passaggio dei dati attraverso i metadati di Stripe, codici, scadenza e prezzi.

## Casi

### `parseGiftCardOrder`

| Caso | Cosa verifica |
| --- | --- |
| normalizza un ordine valido | Spazi ripuliti nel nome, persone convertite in numero, importo **calcolato dal server** (52 000 centesimi = 4 × 130 €) anche se il modulo invia `amount: 1` |
| calcola l'importo: prezzo a persona del pacchetto × persone, anche in CHF | Prestige per 8 in CHF usa il prezzo in franchi; `giftCardAmount('essential', 2, 'eur')` = 190 € |
| richiede un pacchetto valido e rifiuta importi oltre il massimo | Un pacchetto inesistente segnala `package`; 44 persone Prestige (oltre 10 000) segnala `people` |
| rifiuta campi mancanti o fuori dai limiti | 1 persona, luogo vuoto, valuta `usd`, nome vuoto ed e-mail non valida vengono segnalati tutti, nell'ordine del modulo |
| accetta solo città scelte tra i suggerimenti ed entro 100 km dalla sede | Milano (~43 km) va bene; Roma (~480 km) no; un testo scritto senza scegliere dall'elenco (senza coordinate) no |
| richiede l'e-mail del destinatario solo se la gift card va a lui | Consegna al destinatario senza e-mail → errore; consegna all'acquirente → l'e-mail del destinatario viene ignorata |
| limita la lunghezza del messaggio | Un carattere oltre `MESSAGE_MAX_LENGTH` → errore su `message` |

### Metadati Stripe

| Caso | Cosa verifica |
| --- | --- |
| ordine → metadati → ordine | Andata e ritorno senza perdite, con ogni valore entro i 500 caratteri ammessi da Stripe |
| ignora sessioni che non sono gift card | Metadati vuoti, `null` o senza i campi chiave → `null` |
| emette comunque le gift card pagate prima che esistessero i pacchetti | Metadati senza `package` danno un ordine con `package: null` invece di un errore |

### Codici, scadenza e prezzi

| Caso | Cosa verifica |
| --- | --- |
| genera codici nel formato MR-XXXX-XXXX senza caratteri ambigui | 200 codici generati, mai `I`, `L`, `O`, `0`, `1` (facili da confondere quando si dettano) |
| scade dopo 12 mesi | 19/11/2026 → 19/11/2027, stessa ora |
| formatta i prezzi nella lingua e nella valuta dell'ordine | «170 €» in italiano, «€170» in inglese, CHF in entrambi gli ordini possibili (dipende dalla versione ICU di Node) |
| ogni pacchetto ha un prezzo in euro e uno in franchi | `packagePrice` e `giftCardAmount` usano la valuta richiesta |
| i prezzi a persona sono quelli dei menù della pagina Cena privata | Essential / Signature / Prestige hanno gli stessi prezzi (EUR e CHF) dei tre menù nei dizionari italiano e inglese |

## Dati usati

Un ordine Signature per 4 persone a Como (coordinate reali, ~5 km da Chiasso), più coordinate di Milano e Roma per il controllo della distanza.

## Perché è importante

- L'importo non arriva mai dal browser: questo test garantisce che nessuno possa pagare 1 € una cena da 520 €.
- Se Marco cambia un prezzo nella pagina Cena privata senza aggiornare `GIFT_CARD_PACKAGE_PRICES` (o viceversa), l'ultimo caso fallisce.
- I prezzi in CHF sono ancora uguali a quelli in euro e segnati «DA CONFERMARE» nel codice.
