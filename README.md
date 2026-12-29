# Private Chef Marco Rossi — website

[![CI](https://github.com/venturalorenzo94-oss/private-chef-website/actions/workflows/ci.yml/badge.svg)](https://github.com/venturalorenzo94-oss/private-chef-website/actions/workflows/ci.yml)
[![CodeQL](https://github.com/venturalorenzo94-oss/private-chef-website/actions/workflows/codeql.yml/badge.svg)](https://github.com/venturalorenzo94-oss/private-chef-website/actions/workflows/codeql.yml)

Production website for a private chef based in Chiasso, Switzerland: service pages, a guided quote request and an online shop for dinner gift cards, paid by card (Stripe) or bank transfer / TWINT. Bilingual (Italian `/it`, English `/en`).

**Live demo: [private-chef-demo1.netlify.app](https://private-chef-demo1.netlify.app/en)** — built from this repository with placeholder images and no payment keys, so card payment shows as "coming soon" and orders end with a clear "not available" message.

> **About this repository.** This is a public portfolio copy of a site built for a real client. Photos, logo and gift card artwork are replaced by generated placeholders, and contact details by example values. Code, tests and documentation are the same as in production. The site itself is mainly in Italian (the client's language); code, comments and docs are in English.

![Home page](docs/images/home.webp)

![Gift card order: the total and the live preview follow package, guests and currency](docs/images/gift-card.gif)

## Contents

- [Highlights](#highlights)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Engineering decisions](#engineering-decisions)
- [Testing and quality](#testing-and-quality)
- [What I'd improve next](#what-id-improve-next)
- [Getting started](#getting-started)
- [Project structure](#project-structure)
- [Documentation](#documentation)

## Highlights

- **Static first.** Every public page is pre-rendered at build time for both languages; the server only runs for forms, payments and the admin area.
- **Payments that can't be tampered with.** The gift card amount is always recomputed on the server from package × guests; Stripe webhooks are signature-verified.
- **Exactly-once delivery.** Each gift card email is sent once, even when Stripe retries a webhook, two events arrive at the same time, or the owner double-clicks a button. This is built on conditional writes (compare-and-swap with ETags) instead of a database transaction.
- **Owner admin area.** Password-protected page to confirm bank transfers, mark vouchers as redeemed and download PDFs, with a signed cookie and brute-force limits.
- **Abuse protection without CAPTCHAs.** Honeypot plus minimum fill time, per-IP and global daily limits, IPs stored only as salted hashes.
- **Four layers of tests, all in CI.** Unit and property-based tests (~86% line coverage of the server logic, with thresholds), end-to-end tests in a real browser on desktop and mobile, an automated WCAG 2.1 AA audit of every page, and smoke tests after each deploy. Lighthouse, CodeQL and Dependabot run automatically.

## Features

| Page | Italian | English | What it does |
| --- | --- | --- | --- |
| Home | `/it` | `/en` | Introduction, services, entry points to gift cards and quotes |
| About | `/it/chi-sono` | `/en/about` | The chef's story |
| Services | `/it/cena-privata`, … | `/en/private-dinner`, … | One page per service; the private dinner page has a price list and a travel distance estimate |
| Quote | `/it/preventivo` | `/en/quote` | Guided form that writes a ready-to-send WhatsApp / email message |
| Gift card | `/it/gift-card` | `/en/gift-card` | Package, guests, city and currency, with a live preview; card or bank transfer / TWINT |
| Privacy | `/it/privacy` | `/en/privacy` | Privacy notice (text pending from the client) |
| Gift card admin | `/it/gestione-gift-card` | — | Owner-only: confirm payments, redeem vouchers, download PDFs |

The root `/` redirects to `/it` or `/en` based on the browser's `Accept-Language`.

## Tech stack

| Area | Technology | Used for |
| --- | --- | --- |
| Framework | [Next.js 16](https://nextjs.org) (App Router) | Static generation, Server Actions, Route Handlers, `proxy.ts` |
| UI | React 19, CSS Modules | Server and client components, no CSS framework |
| Language | TypeScript (strict) | All code and tests |
| Payments | [Stripe Checkout](https://stripe.com/docs/payments/checkout) + webhooks | Card, Apple Pay, Google Pay |
| Email | [Resend](https://resend.com) | Gift card emails (saved to disk in development) |
| PDF | [pdf-lib](https://pdf-lib.js.org) | Gift card PDF generated on the server |
| Storage | [Netlify Blobs](https://docs.netlify.com/blobs/overview/) | Voucher records and rate-limit counters, with conditional writes |
| Geocoding | [Photon](https://photon.komoot.io) (OpenStreetMap) | Address and city autocomplete, distance checks |
| Hosting | [Netlify](https://www.netlify.com) | Build, CDN, serverless functions |
| Testing | [Vitest](https://vitest.dev), [fast-check](https://fast-check.dev), [Playwright](https://playwright.dev), [axe-core](https://github.com/dequelabs/axe-core) | Unit, property-based, end-to-end, accessibility and smoke tests |
| Quality | GitHub Actions, ESLint, Lighthouse CI, CodeQL, Dependabot | Checks on every pull request, security scanning, dependency updates |

There is no traditional database or CMS: copy lives in typed TypeScript dictionaries, vouchers in Netlify Blobs.

## Architecture

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2"}}}%%
flowchart LR
  subgraph Browser
    U[Visitor]
    M[Owner]
  end

  subgraph Netlify
    CDN[(Static pages<br/>pre-rendered at build)]
    PX[Proxy<br/>language redirect]
    SA[Server Actions<br/>orders, checkout, admin]
    RH[Route Handlers<br/>Stripe webhook, PDF]
    BL[(Netlify Blobs<br/>vouchers, counters)]
  end

  ST[Stripe Checkout]
  RS[Resend]
  PH[Photon]
  WA[WhatsApp / email]

  U -->|pages| CDN
  U -->|/| PX
  U -->|address suggestions| PH
  U -->|quote: pre-written message| WA
  U -->|gift card order| SA
  M -->|admin page| SA
  M -->|download PDF| RH
  SA -->|Checkout Session| ST
  U -->|pays| ST
  ST -->|payment succeeded webhook| RH
  SA --> BL
  RH --> BL
  SA -->|email| RS
  RH -->|email with PDF| RS
```

**Layers**

- **Static pages** (`src/app/[lang]`): generated with `generateStaticParams` for each language; content comes from the dictionaries, so opening a page calls no service.
- **Client components**: only the interactive parts (quote form, gift card picker with preview, address autocomplete, language switcher, menu).
- **Server Actions** (`src/app/actions`): receive forms and re-validate everything on the server.
- **Route Handlers** (`src/app/api`): Stripe webhook with signature check, PDF download for the owner.
- **Domain logic** (`src/lib`): pure, testable functions — order validation, email and PDF content, distances, limits. External services (Stripe, Resend, storage) are injected, so tests use in-memory fakes.
- **Storage** (`src/lib/json-store.ts`): a tiny key → JSON store with conditional writes, backed by Netlify Blobs in production, files in development and memory in tests.

Sequence diagrams for every flow (navigation, quote, card payment, bank transfer, admin) are in [docs/flows](docs/flows/README.md).

## Engineering decisions

| Decision | Why |
| --- | --- |
| Recompute the price on the server | The browser only sends package, guests and currency. A tampered form can't buy a €520 dinner for €1. |
| Exactly-once emails via compare-and-swap | Stripe delivers webhooks *at least once*. Each email is "claimed" with an ETag-conditional write before sending and marked sent afterwards. A claim that is never completed expires after 10 minutes, so a crashed request is retried later instead of being lost. |
| Stripe session → voucher link written first | Two concurrent webhooks for the same session always resolve to the same voucher code, with no orphan records. |
| Webhook returns 500 when delivery fails | Stripe then retries; combined with the exactly-once emails, retrying is always safe. |
| Netlify Blobs instead of a database | A handful of records a month doesn't justify a database; Blobs offers the conditional writes needed for correctness, with no extra service to run. |
| CSP without nonces | Nonces would force every page to render dynamically; keeping pages static was worth allowing `'unsafe-inline'` scripts, with every other directive locked down. |
| Rate limits fail open for orders, closed for login | If the counter store is down, a customer can still order (low risk), but nobody can try admin passwords. |
| No personal data in URLs | Admin links carry only the voucher code; IPs are stored as salted hashes. |
| Typed dictionaries with identical keys | Adding a string in one language and forgetting the other fails the build. |
| Tests read UI text from the dictionaries | End-to-end tests find fields and messages through the same dictionaries the site uses, so a copy change doesn't break them. |

## Testing and quality

| Layer | Tool | What it covers |
| --- | --- | --- |
| Unit | Vitest | 129 tests in 13 files: order validation, pricing, exactly-once email delivery under concurrency, webhook responses, rate limits, quote message, distances, language negotiation, SEO metadata |
| Property-based | fast-check | 13 rules checked on random inputs every run: the amount is always price × guests and ignores browser input, orders survive a round trip through Stripe metadata within Stripe's limits, distances satisfy the triangle inequality, WhatsApp messages arrive unchanged |
| End-to-end | Playwright | The production build in Chromium, desktop and mobile: language redirects and switcher, menu, 404, quote form to WhatsApp, gift card pricing, distance limits, anti-bot, graceful failure without server keys. External calls (Photon, WhatsApp) are intercepted |
| Accessibility | axe-core in Playwright | WCAG 2.1 A/AA rules on all 21 pages. The first run found small gold text below 4.5:1 contrast on the glass panels; the colour was fixed |
| Smoke | Vitest + `fetch` | Run against the deployed site after every Netlify deploy: pages, redirects, 404s, security headers, private admin page, unsigned webhook rejected, robots and sitemap |
| Performance and SEO | Lighthouse CI | Four key pages on every PR; accessibility, best practices and SEO must stay high |

- **Coverage:** ~86% of lines and ~80% of branches of the server logic; CI fails if it drops below the thresholds.
- **CI** ([`ci.yml`](.github/workflows/ci.yml)): lint → type check → unit and property tests with coverage → build → end-to-end and accessibility → Lighthouse. Reports are uploaded as artifacts.
- **Security:** [CodeQL](.github/workflows/codeql.yml) on every PR and weekly; [Dependabot](.github/dependabot.yml) for npm packages and GitHub Actions.
- Every test file has a page next to it with inputs, expected outputs and **what is not covered**: see [tests/README.md](tests/README.md).

## What I'd improve next

- **Close the gaps listed in the test docs.** Delayed payment confirmations and the server actions for bank transfer orders and the admin page are only partly tested; the PDF is generated but its content is not read back in tests.
- **TWINT through Stripe.** Bank transfer and TWINT are confirmed by hand today; Stripe supports TWINT for CHF payments, which would remove the manual step.
- **Visual regression tests.** Playwright screenshots of the main pages would catch layout breaks that functional and accessibility tests miss.
- **A real database if volume grows.** Blobs with conditional writes is right for a few orders a month; reporting, multiple admins or search would justify Postgres.
- **Nonce-based CSP.** Worth revisiting if pages ever stop being fully static, to drop `'unsafe-inline'` for scripts.

## Getting started

Requirements: Node.js 20.9+ and npm.

```bash
npm ci
cp .env.example .env.local   # all variables are optional in development
npm run dev                  # http://localhost:3000
```

| Task | Command |
| --- | --- |
| Lint | `npm run lint` |
| Type check | `npm run typecheck` |
| Unit and property tests | `npm test` |
| With coverage | `npm run test:coverage` |
| End-to-end and accessibility | `npx playwright install chromium` once, then `npm run test:e2e` |
| Smoke tests on a running site | `SMOKE_BASE_URL=http://localhost:3000 npm run test:smoke` |
| Production build | `npm run build` then `npm run start` |

Without API keys the site still works end to end: card payment shows as "coming soon", emails are written to `.gift-card-outbox/` and vouchers to `.gift-card-data/`. The admin page needs `GIFT_CARD_SECRET` (32+ characters) and `GIFT_CARD_ADMIN_PASSWORD`. See [`.env.example`](.env.example).

## Project structure

```text
src/
├─ app/
│  ├─ [lang]/                 # root layout and home page
│  │  ├─ [slug]/              # sub-pages with localized slugs
│  │  └─ gestione-gift-card/  # owner admin area
│  ├─ actions/                # Server Actions: checkout, bank transfer orders, admin
│  ├─ api/                    # Stripe webhook, PDF download
│  ├─ robots.ts, sitemap.ts
│  └─ global-not-found.tsx
├─ components/                # UI by area (home, services, quote, gift-card, privacy…)
├─ lib/
│  ├─ i18n/                   # locales, dictionaries, localized paths, negotiation
│  ├─ gift-card*.ts           # orders, PDF, emails, vouchers, limits, admin auth
│  ├─ json-store.ts           # key → JSON store (Blobs / files / memory)
│  ├─ quote-*.ts              # quote validation and message
│  ├─ geo.ts, travel-fee.ts   # distances and travel fee
│  └─ seo.ts, site-url.ts     # metadata, sitemap, site URL
└─ proxy.ts                   # language redirect for /
tests/
├─ unit/                      # Vitest unit tests, each with its .md page
├─ property/                  # fast-check property-based tests
├─ e2e/                       # Playwright end-to-end and accessibility tests
└─ smoke/                     # HTTP checks against a running or deployed site
docs/                         # flows, gift cards, deploy
```

## Documentation

- [Flows with sequence diagrams](docs/flows/README.md)
- [Gift cards: lifecycle, exactly-once emails, prices, environment](docs/gift-cards.md)
- [Deploy and checks: Netlify, Stripe webhook, security headers, CI](docs/deploy.md)
- [Tests: what each test verifies and what it doesn't](tests/README.md)

## License

Code is released under the [MIT License](LICENSE). The client's name, brand and website copy are not covered by the license.
