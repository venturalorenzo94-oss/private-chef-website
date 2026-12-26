# quote-message.test.ts

**File:** [`tests/unit/quote-message.test.ts`](../../tests/unit/quote-message.test.ts) · **Moduli testati:** [`src/lib/quote-message.ts`](../../src/lib/quote-message.ts), [`src/lib/whatsapp.ts`](../../src/lib/whatsapp.ts)

## Scopo

Verifica il testo che il modulo preventivo compone per Marco: frasi discorsive, in italiano o inglese, che includono solo i campi compilati. Verifica anche che le frasi restino allineate alle opzioni del modulo e che il link WhatsApp sia costruito correttamente.

## Casi

| Gruppo | Caso | Cosa verifica |
| --- | --- | --- |
| `composeQuoteMessage` | con i soli campi obbligatori produce un messaggio breve e completo | Testo esatto con nome, data, invitati e contatto |
| | integra tutti i campi in frasi discorsive | Testo esatto con tipologia, budget, luogo con distanza da Chiasso, servizi, menù, allergie, note e «come mi hai conosciuto» |
| | cita la formula scelta con il prezzo a persona | «Come formula mi interessa il menù 6 portate (120 € / CHF a persona)» |
| | scrive l'intervallo di date per gli eventi di più giorni | «dal … al …» in italiano e «from … to …» in inglese |
| | usa la frase della location quando non c'è un indirizzo | Frase per chi non ha ancora un luogo; singolare per 1 invitato («1 guest») |
| | «Da definire insieme» da solo | Il menù «da definire» ha una frase dedicata |
| frasi allineate alle opzioni del modulo | `it` / `en` | Per ogni elenco di opzioni del modulo (tipologie, location, menù, provenienza) esiste una frase corrispondente, nelle due lingue |
| `lowerFirst` | abbassa solo le parole con iniziale maiuscola | «Personale per il servizio» → minuscolo, «DJ» resta com'è |
| `whatsappUrl` | tiene solo le cifre del numero e codifica il testo | `+39 000 000 0000` → `wa.me/390000000000`, testo con `&` e a capo codificato |

## Dati usati

Un preventivo minimo (`minimal`: Giulia Bianchi, 80 persone, sabato 12 giugno 2027) e i testi veri dei dizionari `it` ed `en`.

## Perché è importante

- È il testo che Marco legge: i casi confrontano il messaggio intero, quindi anche un cambio di punteggiatura nei dizionari va notato e approvato.
- Il controllo «frasi allineate» evita che aggiungere un'opzione al modulo senza la frase corrispondente produca messaggi con buchi o con la frase sbagliata.
