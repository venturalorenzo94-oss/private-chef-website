# gift-cards.test.ts

**Test:** [gift-cards.test.ts](gift-cards.test.ts) · **Code under test:** [src/lib/gift-cards.ts](../../src/lib/gift-cards.ts) · **Cases:** 15 · **Mocks:** none

## What is checked

The basic rules of the gift card: reading and validating the form, calculating the amount, passing the data through Stripe, codes, expiry and prices. The most important guarantee is that **the server decides the amount**, never the browser.

## Starting data

The `parseGiftCardOrder` cases start from this form and change only the fields shown:

| Field | Value | Note |
| --- | --- | --- |
| `package` / `people` | `signature` / `'4'` | 130 € × 4 |
| `venue` | Casa a Como | coordinates 45.8081, 9.0852: 5.3 km from Chiasso |
| `currency` | `eur` | |
| `amount` | `'1'` | **tampered with on purpose**: it must be ignored |
| `buyerName` | `'  Luca   Verdi '` | extra spaces to clean up |
| `buyerEmail` | luca@esempio.it | |
| `recipientName` / `message` | Giulia / Buon compleanno! | |
| `deliverTo` / `recipientEmail` | `buyer` / empty | |

Amounts are in **cents**: 52000 = 520 €.

## Cases

### `parseGiftCardOrder`

| Case | Input (what changes) | Expected output |
| --- | --- | --- |
| normalizes a valid order | nothing | `ok: true` and the full order: `people: 4` (number), `amount: 52000` (not 1), `buyerName: 'Luca Verdi'`, `lang: 'it'`, the other fields unchanged |
| calculates the amount, in CHF too | `prestige`, 8 people, `chf` | valid, `people: 8`, `currency: 'chf'`, amount = Prestige price in CHF × 8 × 100 |
| | `giftCardAmount('essential', 2, 'eur')` | `19000` |
| valid package and maximum amount | package `gold` | invalid: `['package']` |
| | `prestige`, 44 people (10,120 €, above 10,000) | invalid: `['people']` |
| missing or out-of-range fields | 1 person, empty location, currency `usd`, empty name, email `x` | invalid: `['people', 'venue', 'currency', 'buyerName', 'buyerEmail']`, in this order |
| only cities chosen from the suggestions and within 100 km | Milan (43.4 km) | valid |
| | Rome (518 km) | invalid: `['venue']` |
| | empty coordinates (text typed by hand) | invalid: `['venue']` |
| recipient email only if the gift card goes to them | `deliverTo: 'recipient'`, empty email | invalid: `['recipientEmail']` |
| | `deliverTo: 'buyer'`, email `ignorata@esempio.it` | valid, `recipientEmail` **emptied** |
| limits the message length | `MESSAGE_MAX_LENGTH` + 1 = 201 letters "x" | invalid: `['message']` |

### Stripe metadata

The order is saved in the payment as text and read back by the webhook.

| Case | Input | Expected output |
| --- | --- | --- |
| order → metadata → order | valid order, delivery to `g@esempio.it`, English | reading the metadata back gives an identical order; every value is at most 500 characters long (Stripe limit) |
| ignores sessions that are not gift cards | `{}` | `null` |
| | `null` | `null` |
| | 2 people, location `y`, `chf`, amount `'10'` (10 cents, below the minimum of 50) | `null` |
| gift cards paid before packages existed | valid metadata without `package` | the same order with `package: null`: whoever paid still receives it |

### Codes, expiry, prices

| Case | Input | Expected output |
| --- | --- | --- |
| code format | 200 randomly generated codes | all `MR-XXXX-XXXX`, without the ambiguous characters 0, O, 1, I, L |
| expires after 12 months | 19 November 2026, 10:00 UTC | 19 November 2027, 10:00 UTC |
| formats prices | 17000, `eur`, `it` | `170 €` (non-breaking space) |
| | 17000, `eur`, `en` | `€170` |
| | 17000, `chf`, `it` | `CHF 170` or `170 CHF`: it depends on the Node version |

### Packages

| Case | Input | Expected output |
| --- | --- | --- |
| one price in euros and one in francs | Signature in EUR and CHF; Prestige × 3 in CHF | the price in the `GIFT_CARD_PACKAGE_PRICES` table × 100 (and × 3) |
| prices match those on the Private dinner page | the 3 packages, in the Italian and English dictionaries | EUR and CHF prices equal to those of the menu in the same position |

The first case compares the code with its own table, so it does not notice a wrong price. The second one does, but **only if the price changes in just one place**. *Verified: changing only the Prestige price in CHF makes the test fail.*

## What is not covered

- ⚠️ **The exact boundaries.** The cases are far from the limits. *Verified: the tests also pass when the served area is reduced from 100 to 60 km, the maximum amount from 10,000 to 9,000, or the message is extended from 200 to 300 characters.*
- ⚠️ **The recipient's name being required.** *Verified: with the check removed, all tests pass.* The same goes for the 100-character maximum and for cutting the location to 80.
- **Odd numbers of people:** `'4.7'` and `'4abc'` are read as 4.
- **Purchase on 29 February:** the expiry becomes 1 March of the following year.
- **CHF prices** are provisional, the same as the euro ones, and to be confirmed with Marco: the tests cannot tell whether they are right.
- `giftCardFields` (reading from the form) and the creation of the payment in `startGiftCardCheckout`.

The same rules with random data are in [property/gift-cards](../property/gift-cards.test.md).
