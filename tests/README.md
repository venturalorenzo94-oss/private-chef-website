# Tests

The documentation of each test is **next to the file**, with the same name: `geo.test.ts` is explained in `geo.test.md`. Every page gives the inputs, the expected outputs, what is fake (with a diagram when needed) and **what is not covered**.

## Index

### Unit (`unit/`)

They run in Node with [Vitest](https://vitest.dev), without a browser or external services.

| Test | What it covers |
| --- | --- |
| [geo](unit/geo.test.md) | Distances, km format, Photon responses |
| [travel-fee](unit/travel-fee.test.md) | Tiered travel surcharge |
| [quote-form](unit/quote-form.test.md) | Quote form validation |
| [quote-message](unit/quote-message.test.md) | Quote message and WhatsApp link |
| [quote-service](unit/quote-service.test.md) | Links from the services to the quote |
| [gift-cards](unit/gift-cards.test.md) | Order: validation, amount, metadata, codes, prices |
| [gift-card-vouchers](unit/gift-card-vouchers.test.md) | Gift card list, statuses, emails only once |
| [gift-card-fulfillment](unit/gift-card-fulfillment.test.md) | Delivery after a card payment, PDF |
| [gift-card-manual](unit/gift-card-manual.test.md) | Bank transfer / TWINT: emails, links, Marco's access |
| [gift-card-limits](unit/gift-card-limits.test.md) | Anti-abuse limits, wrong passwords, anti-bot |
| [stripe-webhook](unit/stripe-webhook.test.md) | Stripe payment notifications |
| [i18n-negotiate](unit/i18n-negotiate.test.md) | Language choice from `Accept-Language` |
| [seo](unit/seo.test.md) | `SITE_URL`, canonical and hreflang, Open Graph, sitemap, robots |

### Other types

| Test | What it covers |
| --- | --- |
| [property/geo](property/geo.test.md) | Rules on distances, travel, WhatsApp link |
| [property/gift-cards](property/gift-cards.test.md) | Rules on orders, amounts, metadata, codes |
| [smoke/site](smoke/site.test.md) | A running or published site: pages, redirects, headers, SEO |
| [e2e](e2e/README.md) | The site in the browser: navigation, quote, gift card, accessibility |

## What is missing

In the individual pages, *Verified* means that the code was broken on purpose, in a copy of the project, to see how the tests react (December 2026). The most important gaps, none of which the tests notice:

| Gap | Risk | Details |
| --- | --- | --- |
| Payments with delayed confirmation not tested | whoever pays does not receive the gift card | [stripe-webhook](unit/stripe-webhook.test.md#what-is-not-covered) |
| Server actions never tried end to end: bank transfer order, starting a card payment, Marco's management, PDF download | lost orders, or actions without an access check | [gift-card-manual](unit/gift-card-manual.test.md#what-is-not-covered) |
| PDF content not checked | gift card with a wrong code | [gift-card-fulfillment](unit/gift-card-fulfillment.test.md#what-is-not-covered) |
| An expired gift card can be marked as used | to be decided whether it is intended | [gift-card-vouchers](unit/gift-card-vouchers.test.md#what-is-not-covered) |
| Limits (people, distance, orders) tested far from the boundary | a value changed by mistake goes through | [gift-cards](unit/gift-cards.test.md#what-is-not-covered), [gift-card-limits](unit/gift-card-limits.test.md#what-is-not-covered) |
| Required phone not checked in the Quote form | requests without a phone number | [quote-form](unit/quote-form.test.md#what-is-not-covered) |

These files in `src/lib` have no unit tests of their own: `client-ip`, `gift-card-draft`, `gift-card-email`, `gift-card-logo`, `quote-draft`, `stripe`, `i18n/validate`. Some are tested indirectly by the e2e and smoke tests.

## Running them

| Task | Command |
| --- | --- |
| Unit and property | `npm test` |
| With coverage (report in `coverage/index.html`) | `npm run test:coverage` |
| A single file | `npx vitest --run tests/unit/gift-cards.test.ts` |
| A single case (by name) | `npx vitest --run -t "sends the gift card"` |
| In watch mode | `npx vitest` |
| Property-based only | `npx vitest --run tests/property` |
| End-to-end and accessibility | `npm run test:e2e` ([details](e2e/README.md)) |
| Smoke on a running site | `SMOKE_BASE_URL=http://localhost:3000 npm run test:smoke` ([details](smoke/site.test.md)) |

The configuration is in [vitest.config.mts](../vitest.config.mts). CI ([ci.yml](../.github/workflows/ci.yml)) runs unit and property tests with coverage, end-to-end tests and Lighthouse on every pull request.

**On Windows**, if every file fails with `Cannot read properties of undefined (reading 'config')`, the terminal is in a path with a lowercase `c:`. Enter the folder again with an uppercase `C:` and rerun.

## Coverage

`npm run test:coverage` measures how much server logic (`src/lib`, `src/app/api`) is executed by the unit and property-based tests: about 86% of lines and 80% of branches. Left out, with the reason given in [vitest.config.mts](../vitest.config.mts), are the font configuration and the modules that only run in the browser or inside a request (drafts in `sessionStorage`, IP from the headers), tested by the e2e tests. The minimum thresholds are just below the current values: CI fails if coverage drops, and the summary appears on the run page.

Coverage tells which lines are executed, not whether the tests check the result: that is why the real gaps are listed above, one by one.

## Property-based tests

Unit tests check a few hand-picked examples. Property-based tests, written with [fast-check](https://fast-check.dev), describe a **rule that must always hold** and try it on 100 random inputs per run. If the rule breaks, fast-check shrinks the input to the smallest case that violates it and prints the `seed` to reproduce it.

The inputs change every time: the same code can pass today and fail tomorrow, if the rule has a rare exception.

## Conventions

- A new test `name.test.ts` has its `name.test.md` next to it. When the test changes, the page is updated too.
- Everything is in English: case names (sentences that describe the expected behavior), comments and documentation. Only the texts the site shows in Italian stay in Italian.
- One file per module of `src/lib`, with the same name.
- No network in unit tests: external dependencies are passed as parameters (`FulfillmentDeps`, `JsonStore`, `CounterStore`) and the in-memory versions are used.
- Fixed dates instead of the current time.
- Non-breaking spaces in prices are written explicitly (`\u00a0`), because editors tend to lose them.
