# 1. Navigation and languages

How visitors reach the pages and how the language is chosen.

## Root redirect

The root `/` has no page: the proxy ([`src/proxy.ts`](../../src/proxy.ts)) reads the `Accept-Language` header and redirects to the most suitable language. All other pages are static HTML generated at build time and served by the Netlify CDN.

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  autonumber
  actor V as Visitor
  participant P as Proxy (src/proxy.ts)
  participant N as negotiateLocale()
  participant C as Netlify CDN (static pages)

  V->>P: GET /<br/>Accept-Language: en-GB,en#59;q=0.9
  P->>N: languages accepted by the browser
  N-->>P: "en" (or "it" if none is supported)
  P-->>V: 307 Location: /en<br/>Vary: Accept-Language
  V->>C: GET /en
  C-->>V: static HTML of the home page in English
```

- **307** (temporary) redirect: the destination depends on the request.
- `Vary: Accept-Language` prevents a shared cache from serving everyone the same redirect.
- `/it` is the default language.

## Language change

Every page has a localized slug (`/it/preventivo` ↔ `/en/quote`, defined in [`src/lib/i18n/paths.ts`](../../src/lib/i18n/paths.ts)). The IT / EN switcher at the top (link with `hreflang`) leads to the same page in the other language.

The quote form saves its draft in `sessionStorage` on every change ([`src/lib/quote-draft.ts`](../../src/lib/quote-draft.ts)), but resumes it only after a language change: when reloading the page or returning to it later, it starts empty.

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  autonumber
  actor V as Visitor
  participant Q as Quote form
  participant SS as sessionStorage
  participant C as Netlify CDN

  V->>Q: fills in some fields in /it/preventivo
  Q->>SS: saves the draft (on every change)
  V->>Q: click on "EN" (hreflang link)
  Q->>SS: marks the draft "to be resumed"
  V->>C: GET /en/quote
  C-->>V: page in English
  Q->>SS: draft to be resumed?
  SS-->>Q: yes
  Q-->>V: fields restored, then mark removed
```

Unknown slugs, including those of the other language (`/en/preventivo`), return 404 with the [`global-not-found.tsx`](../../src/app/global-not-found.tsx) page.

## In practice

The Private dinner page shows the three menus with the price per person: they are the same three packages as the gift card, and a test keeps them aligned. The address field calculates the distance from Chiasso and warns beyond the included 40 km.
