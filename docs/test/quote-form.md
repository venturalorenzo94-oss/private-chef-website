# quote-form.test.ts

**File:** [`tests/unit/quote-form.test.ts`](../../tests/unit/quote-form.test.ts) · **Modulo testato:** [`src/lib/quote-form.ts`](../../src/lib/quote-form.ts)

## Scopo

Verifica le regole di validazione del modulo preventivo: quali campi sono obbligatori, quando lo diventano in base alla tipologia di evento, e in che ordine vengono segnalati gli errori (lo stesso ordine del modulo, così il focus va sul primo campo da correggere).

## Casi

| Gruppo | Caso | Cosa verifica |
| --- | --- | --- |
| `isValidEmail` | accetta indirizzi validi | Anche con spazi ai lati e con `+tag` e sottodomini |
| | rifiuta indirizzi non validi | Vuoto, senza `@`, senza dominio o estensione, con spazi interni |
| `invalidQuoteFields` | nessun errore con tutti i campi validi | Un modulo completo passa |
| | segnala i campi vuoti o solo spazi | Nome e cognome fatti di soli spazi sono vuoti |
| | e-mail non valida e consenso mancante, nell'ordine del modulo | L'elenco degli errori segue l'ordine dei campi |
| | indirizzo solo se si ha già una location o per la cena privata | `needsAddress` decide se l'indirizzo è obbligatorio |
| | formula solo per la cena privata | `needsFormula` decide se va scelta una formula |
| | budget salvo che per la cena privata | `needsBudget` decide se il budget è obbligatorio |
| | segue l'ordine del modulo: evento, cliente, indirizzo, formula, privacy | Con più errori insieme l'ordine resta quello visivo |
| | per più giorni, data di fine non precedente all'inizio | Data di fine mancante o precedente → errore; uguale o successiva → ok |
| | richiede data e numero di invitati | Entrambi obbligatori |
| `isValidGuests` | accetta / rifiuta | Solo interi positivi (anche con spazi); niente 0, negativi, decimali o testo |
| `isValidPhone` | accetta / rifiuta | Formati comuni con prefisso, barre, parentesi, trattini e punti; niente numeri troppo corti o con lettere |

## Dati usati

Un modulo valido di riferimento (`valid`: Giulia Bianchi, 80 invitati, indirizzo a Milano, budget) da cui ogni caso cambia solo i campi che gli interessano.

## Perché è importante

Il modulo non passa da un server: questa validazione è l'unico controllo prima che il messaggio arrivi a Marco su WhatsApp. Le regole condizionali (indirizzo, formula, budget) sono facili da rompere quando si aggiunge una tipologia di evento.
