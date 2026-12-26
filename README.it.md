# Chef Privato Marco Rossi

> English version: [README.md](README.md). Questa è una copia pubblica per portfolio: immagini segnaposto, contatti sostituiti con valori di esempio.

Sito web di Marco Rossi, chef privato con base a Chiasso (Svizzera): presentazione dei servizi, richiesta di preventivo e vendita di gift card per una cena a domicilio. Il sito è in italiano (`/it`) e inglese (`/en`).

## Indice

- [Funzionalità](#funzionalità)
- [Tecnologie](#tecnologie)
- [Architettura](#architettura)
- [Struttura del progetto](#struttura-del-progetto)
- [Avvio e comandi](#avvio-e-comandi)
- [Documentazione](#documentazione)
- [Da completare](#da-completare)

## Funzionalità

| Pagina | Italiano | Inglese | Cosa fa |
| --- | --- | --- | --- |
| Home | `/it` | `/en` | Presentazione, servizi, accessi a gift card e preventivo |
| Chi sono | `/it/chi-sono` | `/en/about` | Presentazione di Marco |
| Servizi | `/it/cena-privata`, `/it/chef-vacanze`, … | `/en/private-dinner`, … | Una pagina per servizio; la cena privata ha listino e stima della trasferta |
| Preventivo | `/it/preventivo` | `/en/quote` | Modulo guidato che compone un messaggio per WhatsApp o e-mail |
| Gift card | `/it/gift-card` | `/en/gift-card` | Acquisto con carta (Stripe) o bonifico / TWINT, anteprima dal vivo |
| Privacy | `/it/privacy` | `/en/privacy` | Informativa (testo in arrivo) |
| Gestione gift card | `/it/gestione-gift-card` | — | Area riservata a Marco: conferma pagamenti, gift card usate, PDF |

La radice `/` reindirizza a `/it` o `/en` secondo la lingua del browser.

## Tecnologie

| Ambito | Tecnologia | Uso |
| --- | --- | --- |
| Framework | [Next.js 16](https://nextjs.org) (App Router) | Pagine statiche generate in build, server action, route handler, proxy |
| UI | React 19, CSS Modules | Componenti server e client, stili per componente, nessuna libreria CSS |
| Linguaggio | TypeScript 5.9 (strict) | Tutto il codice e i test |
| Font | `next/font` (Cormorant Garamond, Jost, DM Serif Display) | Font scaricati in build e serviti dal sito |
| Pagamenti | [Stripe Checkout](https://stripe.com/docs/payments/checkout) + webhook | Pagamento con carta, Apple Pay, Google Pay |
| E-mail | [Resend](https://resend.com) | E-mail delle gift card (in sviluppo salvate in locale) |
| PDF | [pdf-lib](https://pdf-lib.js.org) | PDF della gift card generato sul server |
| Dati | [Netlify Blobs](https://docs.netlify.com/blobs/overview/) | Elenco delle gift card e contatori anti-spam, con scritture condizionali |
| Indirizzi | [Photon](https://photon.komoot.io) (OpenStreetMap) | Suggerimenti di città e indirizzi nei moduli |
| Hosting | [Netlify](https://www.netlify.com) + `@netlify/plugin-nextjs` | Build, CDN, funzioni per le parti dinamiche |
| Test | [Vitest](https://vitest.dev), fast-check | Test unitari (e property-based) |
| Qualità | ESLint (`eslint-config-next`), GitHub Actions | Lint, tipi, test e build a ogni pull request |

Non c'è un database tradizionale né un CMS: i testi sono nei dizionari TypeScript (`src/lib/i18n/dictionaries`), le gift card su Netlify Blobs.

## Architettura

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
flowchart LR
  subgraph Browser
    U[Visitatore]
    M[Marco]
  end

  subgraph Netlify
    CDN[(Pagine statiche<br/>HTML generato in build)]
    PX[Proxy<br/>redirect di /]
    SA[Server action<br/>ordini, pagamento, gestione]
    RH[Route handler<br/>webhook Stripe, PDF]
    BL[(Netlify Blobs<br/>gift card, contatori)]
  end

  ST[Stripe Checkout]
  RS[Resend]
  PH[Photon]
  WA[WhatsApp / e-mail]

  U -->|pagine| CDN
  U -->|/| PX
  U -->|suggerimenti indirizzi| PH
  U -->|preventivo: messaggio già scritto| WA
  U -->|ordine gift card| SA
  M -->|pagina di gestione| SA
  M -->|scarica PDF| RH
  SA -->|Checkout Session| ST
  U -->|paga| ST
  ST -->|webhook pagamento riuscito| RH
  SA --> BL
  RH --> BL
  SA -->|e-mail| RS
  RH -->|e-mail con PDF| RS
```

### Livelli

- **Pagine statiche.** Home, servizi, preventivo, gift card e privacy sono generate in build per ogni lingua (`generateStaticParams` in `src/app/[lang]`). Il contenuto viene dai dizionari, quindi le pagine non chiamano nessun servizio quando vengono aperte.
- **Componenti client.** Solo le parti interattive girano nel browser: modulo del preventivo, scelta della gift card con anteprima, campo indirizzo con suggerimenti, selettore della lingua, menu.
- **Server action** (`src/app/actions`). Ricevono i moduli e ricontrollano tutto sul server: l'importo della gift card è sempre ricalcolato dal pacchetto e dal numero di persone, mai preso dal browser.
- **Route handler** (`src/app/api`). Webhook di Stripe, con verifica della firma, e download del PDF per Marco.
- **Logica di dominio** (`src/lib`). Funzioni pure e testabili: validazione degli ordini, testi di e-mail e PDF, distanze, limiti. Le dipendenze esterne (Stripe, Resend, archivio) vengono iniettate, così i test usano versioni finte.
- **Dati** (`src/lib/json-store.ts`). Un piccolo archivio chiave → JSON con scritture condizionali: Netlify Blobs in produzione, file in `.gift-card-data/` in sviluppo, memoria nei test.

### Dati delle gift card

Ogni gift card è un record JSON su Netlify Blobs, con chiave `voucher/<codice>`:

```text
VoucherRecord
├─ code          MR-XXXX-XXXX
├─ order         pacchetto, persone, città, valuta, importo, acquirente, destinatario, messaggio, lingua
├─ source        stripe | transfer
├─ status        pending → paid → redeemed
├─ createdAt / paidAt / redeemedAt / expires
├─ paymentRef    id della Checkout Session (solo carta)
└─ emails        { buyer, recipient, chef }: data dell'invio, o «sending:…» mentre è in corso
```

Le scritture condizionali (`onlyIfNew`, `onlyIfMatch`) garantiscono che **ogni e-mail della gift card parta una volta sola**, anche con richieste contemporanee. I dettagli sono in [docs/gift-cards.md](docs/gift-cards.md).

### Lingue

`src/lib/i18n`: due dizionari tipizzati (`it.ts`, `en.ts`) con le stesse chiavi (la build fallisce se non coincidono), slug localizzati per ogni pagina (`paths.ts`) e negoziazione della lingua da `Accept-Language` per il redirect di `/` (`negotiate.ts`, usato da `src/proxy.ts`).

### Sicurezza

- Content-Security-Policy, HSTS, Referrer-Policy e altre intestazioni in `next.config.ts`.
- Area di gestione protetta da password, con cookie firmato e limite ai tentativi sbagliati.
- Trappola anti-bot e limite giornaliero sugli ordini con bonifico.
- Nessun dato personale negli URL; IP salvati solo come impronta.

## Struttura del progetto

| Cartella | Contenuto |
| --- | --- |
| `src/` | Codice dell'applicazione |
| `tests/` | Test (unitari; cartelle pronte per property-based e smoke) |
| `assets/` | `images/`: immagini importate dal codice con `@assets/…` (segnaposto in questa copia) |
| `public/` | File serviti così come sono: icone e immagine Open Graph |
| `docs/` | Documentazione e diagrammi |

```text
src/
├─ app/
│  ├─ [lang]/                 # root layout e Home
│  │  ├─ [slug]/              # sottopagine con slug localizzati
│  │  └─ gestione-gift-card/  # area riservata a Marco
│  ├─ actions/                # server action: pagamento, ordini con bonifico, gestione
│  ├─ api/                    # webhook di Stripe, download del PDF
│  ├─ robots.ts, sitemap.ts
│  └─ global-not-found.tsx
├─ components/                # componenti per area (home, services, quote, gift-card, privacy, …)
├─ lib/
│  ├─ i18n/                   # lingue, dizionari, percorsi, negoziazione
│  ├─ gift-card*.ts           # ordini, PDF, e-mail, elenco, limiti, accesso di Marco
│  ├─ json-store.ts           # archivio JSON (Blobs / file / memoria)
│  ├─ quote-*.ts              # validazione e messaggio del preventivo
│  ├─ geo.ts, travel-fee.ts   # distanze e trasferta
│  └─ seo.ts, site-url.ts     # metadati, sitemap, URL del sito
└─ proxy.ts                   # redirect di / in base alla lingua
```

## Avvio e comandi

Requisiti: Node.js **20.9** o superiore, npm.

| Operazione | Comando |
| --- | --- |
| Installazione | `npm ci` |
| Sviluppo (`http://localhost:3000`) | `npm run dev` |
| Build / avvio del sito compilato | `npm run build` / `npm run start` |
| Lint | `npm run lint` |
| Controllo dei tipi | `npm run typecheck` |
| Test | `npm test` |

Le variabili d'ambiente sono elencate e commentate in [`.env.example`](.env.example): copiarlo in `.env.local`. In sviluppo nessuna è obbligatoria. Senza chiavi la carta compare come «presto disponibile», le e-mail finiscono in `.gift-card-outbox/` e le gift card in `.gift-card-data/`.

## Documentazione

Tutta la documentazione è in [`docs/`](docs/README.md):

- **[Flussi](docs/flussi/README.md)**: diagrammi di sequenza di navigazione, preventivo, gift card con carta e con bonifico, gestione di Marco.
- **[Gift card](docs/gift-cards.md)**: regole dell'elenco, stati, invio una sola volta, prezzi, variabili.
- **[Deploy e controlli](docs/deploy.md)**: Netlify, webhook di Stripe, intestazioni di sicurezza, CI.
- **[Test](docs/test/README.md)**: cosa verifica ogni file di test.

## Da completare

In attesa di testi e dati da Marco:

- il testo dell'informativa privacy (avviso evidenziato in `privacyPage.pending`);
- i dati aziendali nel piè di pagina (segnaposto in `footer.legal`);
- i prezzi delle gift card in CHF, per ora uguali a quelli in euro ([dettagli](docs/gift-cards.md#prezzi-in-chf)).
