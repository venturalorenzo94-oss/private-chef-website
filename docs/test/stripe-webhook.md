# stripe-webhook.test.ts

**File:** [`tests/unit/stripe-webhook.test.ts`](../../tests/unit/stripe-webhook.test.ts) · **Modulo testato:** [`src/app/api/stripe/webhook/route.ts`](../../src/app/api/stripe/webhook/route.ts)

## Scopo

Verifica la route `POST /api/stripe/webhook`, che riceve da Stripe la notifica di pagamento completato. Le richieste sono firmate con la libreria vera di Stripe (`generateTestHeaderString`), mentre la consegna (`fulfillGiftCard`) è sostituita da un finto con `vi.mock`: qui interessa solo come la route reagisce, la consegna è testata in [gift-card-fulfillment](gift-card-fulfillment.md).

## Casi

| Caso | Risposta | Cosa verifica |
| --- | --- | --- |
| rifiuta firme non valide | 400 | Una richiesta firmata con un altro segreto viene scartata senza consegnare nulla: nessuno può fingersi Stripe |
| consegna la gift card per un pagamento completato | 200 | Per `checkout.session.completed` la route chiama la consegna con id della sessione, stato del pagamento e id del pagamento |
| ignora gli altri eventi | 204 | Eventi diversi (es. `customer.created`) ricevono una risposta senza fare nulla |
| risponde 500 se la consegna fallisce, così Stripe riprova | 500 | Se la consegna lancia un errore (es. Resend non risponde) la route restituisce errore, e Stripe ripete l'evento più tardi |

## Dati usati

Un evento `checkout.session.completed` di prova (`cs_test_1`, `pi_test_1`, 170 €) e le variabili `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` simulate.

## Perché è importante

Il codice di risposta decide il comportamento di Stripe: un 200 sbagliato farebbe perdere una gift card pagata, un 500 sbagliato farebbe ripetere l'evento all'infinito. Insieme all'idempotenza della consegna, il 500 rende sicuro riprovare. Vedi il flusso [gift card con carta](../flussi/03-gift-card-carta.md).
