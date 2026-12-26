# Test

I test sono scritti con [Vitest](https://vitest.dev) e girano in Node, senza browser né servizi esterni: Stripe, Resend e Netlify Blobs vengono sostituiti da versioni finte (in memoria) passate come dipendenze. Sono tutti test unitari sulla logica in `src/lib` e sulle route del server.

## Eseguirli

| Operazione | Comando |
| --- | --- |
| Tutti i test | `npm test` |
| Un solo file | `npx vitest --run tests/unit/gift-cards.test.ts` |
| Un solo caso (per nome) | `npx vitest --run -t "invia la gift card"` |
| In modalità watch | `npx vitest` |

La configurazione è in [`vitest.config.mts`](../../vitest.config.mts): ambiente `node`, alias `@/` → `src/` e `@assets/` → `assets/images/`, file `tests/**/*.test.ts`. La CI li esegue a ogni pull request ([`ci.yml`](../../.github/workflows/ci.yml)).

## File di test

| File | Cosa copre | Documentazione |
| --- | --- | --- |
| `geo.test.ts` | Distanze in linea d'aria, formato dei km, risposte di Photon | [geo](geo.md) |
| `travel-fee.test.ts` | Calcolo del costo di trasferta a fasce | [travel-fee](travel-fee.md) |
| `quote-form.test.ts` | Validazione dei campi del modulo preventivo | [quote-form](quote-form.md) |
| `quote-message.test.ts` | Messaggio discorsivo del preventivo e link WhatsApp | [quote-message](quote-message.md) |
| `quote-service.test.ts` | Link dalle pagine dei servizi al preventivo precompilato | [quote-service](quote-service.md) |
| `gift-cards.test.ts` | Ordine della gift card: validazione, importo, metadati, codici, prezzi | [gift-cards](gift-cards.md) |
| `gift-card-vouchers.test.ts` | Elenco delle gift card, stati, invio delle e-mail una volta sola | [gift-card-vouchers](gift-card-vouchers.md) |
| `gift-card-fulfillment.test.ts` | Consegna dopo il pagamento con Stripe, PDF | [gift-card-fulfillment](gift-card-fulfillment.md) |
| `gift-card-manual.test.ts` | Ordini con bonifico / TWINT: e-mail, link, accesso di Marco | [gift-card-manual](gift-card-manual.md) |
| `gift-card-limits.test.ts` | Limiti anti-spam, password sbagliate, trappola anti-bot | [gift-card-limits](gift-card-limits.md) |
| `stripe-webhook.test.ts` | Route del webhook di Stripe: firma, eventi, errori | [stripe-webhook](stripe-webhook.md) |

Le cartelle `tests/property/`, `tests/smoke/` e `tests/helpers/` sono pronte ma ancora vuote: i test smoke HTTP sono descritti in [deploy.md](../deploy.md#test-smoke).

## Convenzioni

- Nomi dei casi in italiano, come frasi che descrivono il comportamento atteso («invia la gift card a chi compra e la notifica a Marco»).
- Un file per modulo di `src/lib`, con lo stesso nome.
- Nessuna rete: le dipendenze esterne si passano come parametri (`FulfillmentDeps`, `JsonStore`, `CounterStore`) e nei test si usano le versioni in memoria (`memoryJsonStore`, `memoryStore`).
- Date fisse (`new Date('2026-12-20T10:00:00Z')`) invece dell'ora corrente, così i risultati non cambiano da un giorno all'altro.
- Gli spazi non separabili nei prezzi formattati sono scritti esplicitamente (`\u00a0`), perché gli editor tendono a perderli.
