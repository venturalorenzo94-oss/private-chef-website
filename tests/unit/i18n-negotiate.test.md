# i18n-negotiate.test.ts

**Test:** [i18n-negotiate.test.ts](i18n-negotiate.test.ts) · **Code under test:** [src/lib/i18n/negotiate.ts](../../src/lib/i18n/negotiate.ts) · **Cases:** 7 · **Mocks:** none

## What is checked

When someone opens the root `/`, [src/proxy.ts](../../src/proxy.ts) sends them to `/it` or `/en` based on the browser's `Accept-Language` header. `parseAcceptLanguage` reads the header, `negotiateLocale` chooses the language.

## Cases

| Case | Input (`Accept-Language`) | Expected output |
| --- | --- | --- |
| reads tag, subtag, q and position | `en-GB,en;q=0.9, IT;q=0.5` | three lowercase entries: `en-gb` (q 1), `en` (q 0.9), `it` (q 0.5), with their position |
| drops empty entries and invalid q values | `it;q=1.5, en;q=abc, , de;q=0.123, fr;q=0.1234` | only `de` (q 0.123): RFC 9110 wants q between 0 and 1 with at most three decimals |
| without a header | `null`, `undefined`, `''` | empty list |
| chooses the highest q | `de-DE, en;q=0.8, it;q=0.9` | `it` |
| | `en-US,en;q=0.9,it;q=0.8` | `en` |
| with equal q the first wins | `en;q=0.7, it;q=0.7` | `en` |
| ignores q=0 and the wildcard | `en;q=0, *` | `it` (English is refused, `*` does not count) |
| | `*, en;q=0.1` | `en` |
| without supported languages | `de-CH, fr;q=0.9` and `null` | `it` |

## What is not covered

- The actual redirect (code 307, `Vary: Accept-Language`): the [e2e](../e2e/navigation.spec.md) and [smoke](../smoke/site.test.md) tests check it.
- Parameters other than `q` in the entries (e.g. `en;level=1`), which the function ignores.
