# End-to-end tests

A real browser ([Playwright](https://playwright.dev), Chromium) opens the site built for production and uses it like a visitor: it clicks, fills in forms, changes language. Unit tests check the logic function by function; these check that the pages work from start to finish.

| Test | Documentation |
| --- | --- |
| [navigation.spec.ts](navigation.spec.ts) | [Languages, menu, 404 page](navigation.spec.md) |
| [quote.spec.ts](quote.spec.ts) | [Quote form up to WhatsApp](quote.spec.md) |
| [gift-card.spec.ts](gift-card.spec.ts) | [Gift card form](gift-card.spec.md) |
| [accessibility.spec.ts](accessibility.spec.ts) | [Accessibility of every page](accessibility.spec.md) |

## Running them

| Task | Command |
| --- | --- |
| All tests (builds the site and starts it on port 3100) | `npm run test:e2e` |
| Desktop only or mobile only | `npx playwright test --project=desktop` |
| A single file | `npx playwright test tests/e2e/gift-card.spec.ts` |
| A single case (by name) | `npx playwright test -g "WhatsApp"` |
| With the browser visible, step by step | `npx playwright test --ui` |
| HTML report of the last run | `npx playwright show-report` |

The first time, the browser must be downloaded: `npx playwright install chromium`.

## How they work

The configuration is in [playwright.config.ts](../../playwright.config.ts).

- **Production site.** Playwright runs `npm run build` and `npm run start` on port 3100 by itself and waits for a response. In CI the build is already a separate step. Locally, if a server is already running on that port, it is reused.
- **Always without keys.** The Stripe, Resend and gift card variables are empty even if there is a `.env.local`: the tests create no payments and send no emails. The build made by `npm run test:e2e` replaces the one in `.next/`: before trying the site with the keys, run `npm run build` again.
- **Two devices.** Every test runs as `desktop` (desktop Chrome) and as `mobile` (Pixel 7).
- **No external network.** [fixtures.ts](fixtures.ts) intercepts the browser's calls.
- **Texts from the dictionaries.** Labels and messages are read from `src/lib/i18n/dictionaries`: if a text changes, the tests stay valid.
- **On failure** Playwright saves screenshots and traces (open them with `npx playwright show-trace`). In CI the report is among the run's artifacts.

## What is fake

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
flowchart LR
  T[Playwright test] --> B[Chromium]
  B --> S[Real site<br/>next start, port 3100<br/>without keys]
  B --> F{fixtures.ts}
  F -->|photon.komoot.io| P[Fake response<br/>Como, Milan, Rome]
  F -->|wa.me| W[Empty page]
```

The fake Photon knows three cities and answers if the first three letters searched match:

| City | Distance from Chiasso | Used to test |
| --- | --- | --- |
| Como | 5.3 km | travel included |
| Milan | 43.4 km | surcharge beyond 40 km |
| Rome | 518 km | outside the served area (100 km) |

## What is not covered

Card payment, gift card delivery and the management page need real keys and services. The logic is in the unit tests ([gift-card-fulfillment](../unit/gift-card-fulfillment.test.md), [stripe-webhook](../unit/stripe-webhook.test.md)); the whole path must be tried by hand with the Stripe test keys and `stripe listen` ([deploy](../../docs/deploy.md)).
