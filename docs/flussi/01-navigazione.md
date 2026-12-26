# 1. Navigazione e lingue

Come si arriva alle pagine e come viene scelta la lingua.

## Redirect della radice

La radice `/` non ha una pagina: il proxy ([`src/proxy.ts`](../../src/proxy.ts)) legge l'intestazione `Accept-Language` e reindirizza alla lingua più adatta. Tutte le altre pagine sono HTML statico generato in build e servito dalla CDN di Netlify.

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  autonumber
  actor V as Visitatore
  participant P as Proxy (src/proxy.ts)
  participant N as negotiateLocale()
  participant C as CDN Netlify (pagine statiche)

  V->>P: GET /<br/>Accept-Language: en-GB,en#59;q=0.9
  P->>N: lingue accettate dal browser
  N-->>P: "en" (oppure "it" se nessuna è supportata)
  P-->>V: 307 Location: /en<br/>Vary: Accept-Language
  V->>C: GET /en
  C-->>V: HTML statico della Home in inglese
```

- Redirect **307** (temporaneo): la destinazione dipende dalla richiesta.
- `Vary: Accept-Language` evita che una cache condivisa serva a tutti lo stesso redirect.
- `/it` è la lingua predefinita.

## Cambio di lingua

Ogni pagina ha uno slug localizzato (`/it/preventivo` ↔ `/en/quote`, definiti in [`src/lib/i18n/paths.ts`](../../src/lib/i18n/paths.ts)). Il selettore IT / EN in alto (link con `hreflang`) porta alla stessa pagina nell'altra lingua.

Il modulo del preventivo salva la bozza in `sessionStorage` a ogni modifica ([`src/lib/quote-draft.ts`](../../src/lib/quote-draft.ts)), ma la riprende solo dopo un cambio di lingua: ricaricando la pagina o tornandoci più tardi riparte vuoto.

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  autonumber
  actor V as Visitatore
  participant Q as Modulo preventivo
  participant SS as sessionStorage
  participant C as CDN Netlify

  V->>Q: compila alcuni campi in /it/preventivo
  Q->>SS: salva la bozza (a ogni modifica)
  V->>Q: clic su «EN» (link hreflang)
  Q->>SS: segna la bozza «da riprendere»
  V->>C: GET /en/quote
  C-->>V: pagina in inglese
  Q->>SS: bozza da riprendere?
  SS-->>Q: sì
  Q-->>V: campi ripristinati, poi indicazione tolta
```

Gli slug sconosciuti, anche quelli dell'altra lingua (`/en/preventivo`), rispondono 404 con la pagina [`global-not-found.tsx`](../../src/app/global-not-found.tsx).

## In pratica

La pagina Cena privata mostra i tre menù con il prezzo a persona: sono gli stessi tre pacchetti della gift card, e un test li tiene allineati. Il campo indirizzo calcola la distanza da Chiasso e avvisa oltre i 40 km inclusi.
