# seo.test.ts

**Test:** [seo.test.ts](seo.test.ts) · **Code under test:** [src/lib/site-url.ts](../../src/lib/site-url.ts), [src/lib/seo.ts](../../src/lib/seo.ts) · **Cases:** 8 · **Mocks:** none

## What is checked

`SITE_URL` is the public address of the site: it is used for the return links from Stripe, the canonicals and the sitemap. `resolveBaseUrl` validates it (a wrong value makes the build fail). The functions in `seo.ts` build metadata, sitemap and robots from that address. In the tests the address is `https://www.example.com`.

## Cases

| Case | Input | Expected output |
| --- | --- | --- |
| uses the local site without a value | `undefined`, `'   '` | `http://localhost:3000` |
| normalizes | `' https://www.example.com/// '` | `https://www.example.com` |
| | `https://www.example.com/sito/?a=1#x` | `https://www.example.com/sito` (query and fragment removed) |
| rejects invalid URLs | `www.example.com`, `ftp://example.com`, `javascript:alert(1)` | "Invalid base URL" error |
| `absoluteUrl` | base with or without a trailing `/`, path with or without a leading `/` | a single slash in between |
| canonical and hreflang | Quote page in English | canonical `/en/quote`; alternates `it` → `/it/preventivo`, `en` → `/en/quote`, `x-default` → Italian version |
| Open Graph | home page in Italian | URL `/it`, `og:locale` `it_IT`, image `/og-image.png` 1200×630 |
| sitemap | — | contains `/it/gift-card` and `/en/private-dinner`, no repeated URL, every entry with the `it` and `en` alternates |
| robots | — | everything allowed except `/api/` and `/it/gestione-gift-card`; absolute sitemap |

## What is not covered

- `getBaseUrl()`, which reads `process.env.SITE_URL`: it is one line, tested indirectly by build, e2e and smoke.
- Titles and descriptions of the individual pages: they come from the dictionaries, whose completeness is checked at build time by `i18n/validate`.
- The content of `robots.txt` and `sitemap.xml` as actually served: the [smoke](../smoke/site.test.md) tests check it.
