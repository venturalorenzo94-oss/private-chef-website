# Deploy and checks

## Netlify

The [`netlify.toml`](../netlify.toml) file configures the Next.js build and the `.next` publish directory, and explicitly registers Netlify's Next.js runtime (`@netlify/plugin-nextjs`, installed as a development dependency), which serves the pages and the redirect of the root `/` to `/it` or `/en`. Without the runtime, Netlify publishes `.next` as static files and every URL returns 404. The deploy must run the build: publishing the source files directly does not make the site's pages available.

Environment variables go in *Site configuration → Environment variables* (list in [`.env.example`](../.env.example)). Netlify Blobs, used for the gift cards and the anti-spam limits, needs no configuration: it is automatically available in the site's functions.

### `SITE_URL`

| Variable   | Description                                                 | Example                                | Default                 |
| ---------- | ----------------------------------------------------------- | -------------------------------------- | ----------------------- |
| `SITE_URL` | Absolute base URL of the site (canonical, hreflang, Open Graph, links in emails) | `https://www.example.com` | `http://localhost:3000` |

- If `SITE_URL` is not set (or is empty), `http://localhost:3000` is used.
- If `SITE_URL` is not an absolute `http`/`https` URL, the build fails with an error message.
- The base URL is fixed at build time: **changing `SITE_URL` requires a new build**.

### Stripe webhook

Stripe Dashboard → Developers → Webhooks: endpoint `https://<site>/api/stripe/webhook`, events `checkout.session.completed` and `checkout.session.async_payment_succeeded`. The secret (`whsec_…`) goes in `STRIPE_WEBHOOK_SECRET`.

## Running locally

- `npm run dev`: emails saved in `.gift-card-outbox/`, gift cards in `.gift-card-data/`, limits counted in memory.
- `npm run start` (after `npm run build`) runs in production mode: it needs `RESEND_API_KEY` and Netlify Blobs, so to try payments locally use `npm run dev` or `netlify dev`.
- To receive Stripe webhooks locally: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.

## Security headers

Defined in [`next.config.ts`](../next.config.ts) for all pages:

- **Content-Security-Policy** without nonces, so pages stay static. Inline scripts and styles are allowed (Next.js uses them for hydration); external connections are limited to Photon (address suggestions), forms can only go to the site and to Stripe Checkout, and the site cannot be framed in other pages.
- `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Permissions-Policy` (no camera, microphone, location or payments from the browser), `Strict-Transport-Security` for one year.
- The gift card management page and the gift card APIs also have `Cache-Control: private, no-store` and `X-Robots-Tag: noindex`, and are excluded in `robots.txt`.

If an external service called by the browser (script, font, API) is added, it must be added to the CSP, otherwise the browser blocks it.

## Continuous integration

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on every pull request (and every push to `main`):

1. installation, lint and type checking;
2. unit and property-based tests with coverage: the run fails if it drops below the thresholds in [`vitest.config.mts`](../vitest.config.mts), and the summary appears on the run page;
3. build;
4. end-to-end and accessibility tests with Playwright ([tests/e2e](../tests/e2e/README.md));
5. Lighthouse on the main pages ([`lighthouserc.json`](../lighthouserc.json)): accessibility below 95, best practices or SEO below 90 make the run fail, performance below 80 only gives a warning (it varies a lot on CI machines). The reports can be downloaded from the run page.

Other automatic checks:

- [`codeql.yml`](../.github/workflows/codeql.yml): security analysis of the code with CodeQL, on every pull request and every Monday. It only runs on public repositories (private ones need a paid plan).
- [`dependabot.yml`](../.github/dependabot.yml): weekly pull requests to update npm packages (minor and patch grouped; Next.js patch only) and monthly ones for GitHub actions.
- [`smoke.yml`](../.github/workflows/smoke.yml): smoke tests after every deploy (below).

## Smoke tests

The HTTP smoke tests (`tests/smoke/`) check a running or published site: pages, redirects, 404, security headers, robots and sitemap. They start automatically after every successful deploy on Netlify ([`smoke.yml`](../.github/workflows/smoke.yml)) and can be run by hand:

```bash
SMOKE_BASE_URL=https://<deploy-url> npm run test:smoke
```

Details in [tests/smoke](../tests/smoke/site.test.md).
