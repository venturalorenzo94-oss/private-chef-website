# Deploy e controlli

## Netlify

Il file [`netlify.toml`](../netlify.toml) configura la build Next.js e la directory di pubblicazione `.next`, e registra esplicitamente il runtime Next.js di Netlify (`@netlify/plugin-nextjs`, installato come dipendenza di sviluppo) che serve le pagine e il redirect della radice `/` verso `/it` o `/en`. Senza il runtime, Netlify pubblica `.next` come file statici e ogni URL risponde 404. Il deploy deve eseguire la build: pubblicare direttamente i sorgenti non rende disponibili le pagine del sito.

Le variabili d'ambiente vanno in *Site configuration → Environment variables* (elenco in [`.env.example`](../.env.example)). Netlify Blobs, usato per le gift card e per i limiti anti-spam, non richiede configurazione: è disponibile in automatico nelle funzioni del sito.

### `SITE_URL`

| Variabile  | Descrizione                                                 | Esempio                                | Valore predefinito      |
| ---------- | ----------------------------------------------------------- | -------------------------------------- | ----------------------- |
| `SITE_URL` | URL_Base assoluto del sito (canonical, hreflang, Open Graph, link nelle e-mail) | `https://www.example.com` | `http://localhost:3000` |

- Se `SITE_URL` non è impostata (o è vuota) viene usato `http://localhost:3000`.
- Se `SITE_URL` non è un URL assoluto `http`/`https`, la build fallisce con un messaggio d'errore.
- L'URL_Base viene fissato al momento della build: **cambiare `SITE_URL` richiede una nuova build**.

### Webhook di Stripe

Dashboard Stripe → Sviluppatori → Webhook: endpoint `https://<sito>/api/stripe/webhook`, eventi `checkout.session.completed` e `checkout.session.async_payment_succeeded`. Il segreto (`whsec_…`) va in `STRIPE_WEBHOOK_SECRET`.

## Avvio in locale

- `npm run dev`: e-mail salvate in `.gift-card-outbox/`, gift card in `.gift-card-data/`, limiti contati in memoria.
- `npm run start` (dopo `npm run build`) gira in modalità produzione: servono `RESEND_API_KEY` e Netlify Blobs, quindi per provare i pagamenti in locale conviene `npm run dev` oppure `netlify dev`.
- Per ricevere i webhook di Stripe in locale: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.

## Intestazioni di sicurezza

Definite in [`next.config.ts`](../next.config.ts) per tutte le pagine:

- **Content-Security-Policy** senza nonce, così le pagine restano statiche. Script e stili inline sono permessi (Next.js li usa per l'idratazione); le connessioni esterne sono limitate a Photon (suggerimenti degli indirizzi), i moduli possono andare solo al sito e a Stripe Checkout, e il sito non può essere incorniciato in altre pagine.
- `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Permissions-Policy` (niente fotocamera, microfono, posizione, pagamenti dal browser), `Strict-Transport-Security` per un anno.
- La pagina di gestione delle gift card e le API delle gift card hanno in più `Cache-Control: private, no-store` e `X-Robots-Tag: noindex`, e sono escluse in `robots.txt`.

Se si aggiunge un servizio esterno chiamato dal browser (script, font, API), va aggiunto alla CSP, altrimenti il browser lo blocca.

## Integrazione continua

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) esegue a ogni pull request (e a ogni push su `main`) installazione, lint, controllo dei tipi, test e build.

## Test smoke

I test smoke HTTP (`tests/smoke/`) sono pensati per verificare il sito compilato e avviato e vengono attivati dalla variabile `SMOKE_BASE_URL`; senza di essa sono saltati, così `npm test` resta veloce. Al momento la cartella non contiene ancora test. Utilizzo previsto:

```bash
npm run build && npm run start
# in un altro terminale
SMOKE_BASE_URL=http://localhost:3000 npm test
```
