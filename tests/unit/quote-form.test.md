# quote-form.test.ts

**Test:** [quote-form.test.ts](quote-form.test.ts) · **Code under test:** [src/lib/quote-form.ts](../../src/lib/quote-form.ts) · **Cases:** 35 · **Mocks:** none

## What is checked

The validation of the Quote form. `invalidQuoteFields(fields)` returns the list of wrong fields, **in form order**: the first one receives the focus. An empty list means the form can be submitted. The quote does not go through a server: this is **the only check** before the message reaches Marco.

## Starting data

Every `invalidQuoteFields` case starts from this valid form and changes only the fields shown:

| Field | Value | Field | Value |
| --- | --- | --- | --- |
| `firstName` | Giulia | `guests` | `'80'` |
| `lastName` | Bianchi | `needsAddress` | `true` |
| `email` | giulia@esempio.it | `address` | Villa Necchi, Milano |
| `phone` | +39 333 123 4567 | `needsFormula` / `formula` | `false` / empty |
| `date` | 2027-06-12 | `needsBudget` / `budget` | `true` / 1.500 € in totale |
| `multiDay` / `dateEnd` | `false` / empty | `privacy` | `true` |

`formula` is the menu option of a private dinner.

## Cases

### `invalidQuoteFields`

| Case | What changes from the valid form | Expected output |
| --- | --- | --- |
| no errors with all fields valid | nothing | `[]` |
| empty or whitespace-only fields | first name = two spaces, last name empty | `['firstName', 'lastName']` |
| invalid email and missing consent | first name empty, last name `B`, email `x`, no privacy | `['firstName', 'email', 'privacy']` |
| address only when needed | `needsAddress` yes, address = two spaces | `['address']` |
| | `needsAddress` no, address empty | `[]` |
| menu option only for a private dinner | `needsFormula` yes, menu option empty | `['formula']` |
| | `needsFormula` yes, menu option `'2'` | `[]` |
| | `needsFormula` no, menu option empty | `[]` |
| budget except for a private dinner | `needsBudget` yes, budget = two spaces | `['budget']` |
| | `needsBudget` no, budget empty | `[]` |
| follows the form order | first name, date and address empty, menu option required but empty, no privacy | `['date', 'firstName', 'address', 'formula', 'privacy']` |
| several days: end date not before the start (12 June 2027) | `multiDay`, end empty | `['dateEnd']` |
| | `multiDay`, end 10 June (before) | `['dateEnd']` |
| | `multiDay`, end 12 June (same day) | `[]` |
| | `multiDay`, end 14 June (after) | `[]` |
| requires date and number of guests | date and guests empty | `['date', 'guests']` |

### Single-field validators

Each value is a separate case.

| Function | Accepts (`true`) | Rejects (`false`) |
| --- | --- | --- |
| `isValidEmail` | `giulia@esempio.it` · `' a@b.co '` (spaces at the ends) · `nome.cognome+tag@sub.dominio.com` | empty · `giulia` · `giulia@` · `giulia@esempio` · `@esempio.it` · `giu lia@esempio.it` |
| `isValidGuests` | `'1'` · `'80'` · `' 12 '` | empty · `'0'` · `'-3'` · `'2.5'` · `'tanti'` ("many") |
| `isValidPhone` | `+39 333 123 4567` · `0332/123456` · `(041) 79-12-34` · `+41.79.123.45.67` | empty · only spaces · `12345` (5 digits) · `tel. 333` · `333 abc 4567` |

## What is not covered

- ⚠️ **The phone being required in the form.** `isValidPhone` is tested on its own, but no case checks that `invalidQuoteFields` uses it. *Verified: with the phone check removed from the form, all tests pass.*
- **Past or non-existent dates:** the function only checks that the date is not empty, so `2020-01-01` is accepted.
- **Numbers in odd formats:** `'1e2'` and `'0x10'` are accepted as a number of guests.
- **The exact 6-digit limit** of the phone (only 5 is tried, and rejected).
- The connection with the page (focus, error messages) is in the [quote e2e tests](../e2e/quote.spec.md).
