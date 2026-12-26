# quote-service.test.ts

**File:** [`tests/unit/quote-service.test.ts`](../../tests/unit/quote-service.test.ts) · **Modulo testato:** [`src/lib/quote-service.ts`](../../src/lib/quote-service.ts)

## Scopo

Verifica il collegamento tra le pagine dei servizi e il preventivo: il pulsante «Richiedi un preventivo» di ogni servizio porta a `/it/preventivo?servizio=<slug>` e il modulo si apre con la tipologia di evento già scelta.

## Casi

| Caso | Cosa verifica |
| --- | --- |
| crea il link al Preventivo con lo slug del servizio nella lingua della pagina | `privateChef` in italiano → `/it/preventivo?servizio=cena-privata`; `cookingClasses` in inglese → `/en/quote?servizio=cooking-classes` |
| riconosce solo servizi validi nella lingua della pagina | Ogni servizio fa andata e ritorno (link → parametro → servizio); slug di altre pagine, dell'altra lingua o assenti vengono ignorati |
| ogni tipologia indicata esiste nel modulo, in entrambe le lingue | La mappa servizio → tipologia (`SERVICE_EVENT_TYPE`) punta a voci esistenti: «Cena privata», «Chef privato per la tua vacanza», «Evento aziendale»; il catering non preseleziona nulla |

## Perché è importante

Le tipologie del modulo sono indicate per posizione nell'elenco del dizionario: se qualcuno riordina o aggiunge tipologie, questo test segnala subito che un servizio preselezionerebbe la voce sbagliata.
