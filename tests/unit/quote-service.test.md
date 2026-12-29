# quote-service.test.ts

**Test:** [quote-service.test.ts](quote-service.test.ts) · **Code under test:** [src/lib/quote-service.ts](../../src/lib/quote-service.ts) · **Cases:** 3 · **Mocks:** none

## What is checked

A service page leads to the Quote form with the event type already chosen. The service travels in the URL, in the `servizio` parameter. These tests check the link, how it is read, and its match with the form options. Options are identified by position: reordering them in the dictionary would preselect the wrong one.

## Cases

### Creates the Quote link with the slug in the page language

| Input of `quotePathForService` | Expected output |
| --- | --- |
| `'it'`, `'privateChef'` | `/it/preventivo?servizio=cena-privata` |
| `'en'`, `'cookingClasses'` | `/en/quote?servizio=cooking-classes` |

### Recognizes only services valid in the page language

| Input of `serviceFromParam('it', …)` | Expected output |
| --- | --- |
| the Italian slug of each of the 5 services, taken from the generated link | the original service (round trip) |
| `'preventivo'` (a real page, but not a service) | `undefined` |
| `'private-dinner'` (English slug on an Italian page) | `undefined` |
| `null` (missing parameter) | `undefined` |

### Every given type exists in the form, in both languages

| Service | Expected preselected option |
| --- | --- |
| `privateChef` | "Cena privata" (private dinner) |
| `holidayChef` | "Chef privato per la tua vacanza" (private chef for your holiday) |
| `corporateEvents` | "Evento aziendale" (corporate event) |
| `catering` | none (`null`): it applies to weddings, birthdays and other parties |

In English the test only checks that the option with the same index exists, not which one it is.

## What is not covered

- **`cookingClasses`** has no expected value. *Verified: assigning it "Private dinner" by mistake, all tests pass.*
- The round trip of all the **English** slugs (Italian only).
- The form actually reading the parameter and selecting the option: there is no e2e test for it either.
