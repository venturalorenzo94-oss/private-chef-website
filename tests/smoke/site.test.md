# site.test.ts (smoke)

**Test:** [site.test.ts](site.test.ts) · **What is tested:** a site already running or published · **Cases:** 7 · **Mocks:** none

## What is checked

Real HTTP requests, without a browser: status, headers and HTML of the responses. They are mostly useful **after a deploy**, to notice a wrong configuration right away. They submit no forms and create no orders: they can be run on production.

They only run with `SMOKE_BASE_URL`. Without it, `npm test` marks them as **skipped** (7 skipped): this is normal.

## Running them

```bash
npm run build && npm run start
# in another terminal
SMOKE_BASE_URL=http://localhost:3000 npm run test:smoke
```

In PowerShell: `$env:SMOKE_BASE_URL='http://localhost:3000'; npm run test:smoke`. For the published site, just change the URL.

## Cases

| Case | Request | Expected response |
| --- | --- | --- |
| every page returns 200 in the right language | GET of the 10 pages in Italian and English (20 addresses) | 200, `text/html`, `<html lang>` equal to the language in the address |
| the root redirects to the browser language | GET `/` with `Accept-Language: en-GB,en;q=0.9` | 307 to `/en`, `Vary` with `accept-language` |
| | GET `/` with `Accept-Language: it-CH` | to `/it` |
| unknown URLs return 404 | `/it/pagina-inesistente`, `/en/preventivo`, `/fr` | 404 |
| security headers | GET `/it` | CSP with `default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`; HSTS with `max-age`; `nosniff`; `X-Frame-Options: DENY`; `Referrer-Policy: strict-origin-when-cross-origin` |
| management page out of caches and search engines | GET `/it/gestione-gift-card` | `Cache-Control` with `no-store`, `X-Robots-Tag` with `noindex` |
| Stripe webhook without a signature | POST `/api/stripe/webhook`, body `{}` | any error, never 2xx: 400 with Stripe configured, 500 without keys |
| `robots.txt` and `sitemap.xml` | GET of both | robots points to the sitemap; the sitemap contains all 20 addresses |

## Automatically after every deploy

The [smoke.yml](../../.github/workflows/smoke.yml) workflow starts when Netlify reports a successful deploy to GitHub (`deployment_status` event), for previews and production, and uses the URL of the deploy. It can also be run manually: Actions → Smoke → Run workflow, giving the URL.

To check on the first deploy: Netlify sends statuses to GitHub if the site is connected through the Netlify GitHub App. If no "Smoke" run appears in Actions, the option must be enabled in the site's deploy notifications on Netlify.

## What is not covered

- **That payments, emails and storage work** on the published site. The webhook without a signature also fails if the keys are missing, so the test does **not** report a forgotten Stripe configuration.
- Page content, images and JavaScript: the [e2e](../e2e/README.md) tests check them.
- Security headers on pages other than `/it`.
