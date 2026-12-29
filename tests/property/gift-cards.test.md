# gift-cards.test.ts (property-based)

**Test:** [gift-cards.test.ts](gift-cards.test.ts) · **Code under test:** [gift-cards.ts](../../src/lib/gift-cards.ts), [gift-card-voucher.ts](../../src/lib/gift-card-voucher.ts) · **Cases:** 7 · **Mocks:** none

Each case is a rule tried on 100 random inputs per run. How it works, and what happens when it fails: [test README](../README.md#property-based-tests).

## Generated inputs

**Plausible form** (`orderFields`):

| Field | Values |
| --- | --- |
| package | one of the three |
| people | from 2 to 40 |
| location | random text up to 120 characters |
| coordinates | within 0.4 degrees of Chiasso, so always in the served area |
| currency | `eur`, `chf`, `EUR`, `CHF` |
| names | random text up to 100 characters, never only spaces |
| emails | random addresses |
| message | random text up to 200 characters |
| delivery | to the buyer or to the recipient |
| `amount` | a random number, as in a tampered form |

If the generated form is not valid (for example because of an unusual email), the cases that need an order discard it and try another.

## Cases

| Rule | Input | Expected result |
| --- | --- | --- |
| `parseGiftCardOrder` never throws | completely random fields and values, Italian or English | always an answer with `ok` true or false, never a 500 error |
| the amount is always price × people | plausible form with a random `amount` | amount equal to `giftCardAmount(…)`, between 50 and 10,000; `amount` ignored |
| an order goes through Stripe without losing anything | valid order | written to the metadata and read back, it is identical |
| respects the Stripe limits | valid order | at most 50 keys, of 40 characters, with values of 500 |
| arbitrary metadata, without throwing | random keys and values | `null` or an order of at least 50 |
| the code always has the right format | a random sequence of numbers in place of the generator | `MR-XXXX-XXXX`, without 0, O, 1, I, L |
| the PDF text is stable | random text with emoji | cleaning it twice gives the same result; no double spaces or spaces at the ends |

## What is not covered

- **Why** a form is rejected: the test only checks that nothing is thrown. The reasons are in [unit/gift-cards](../unit/gift-cards.test.md).
- "Arbitrary metadata" generates almost only meaningless keys, so the result is almost always `null`: the branch with a valid order is rarely tried.
- That `printableText` (preview) removes the **same** characters as the PDF: only stability is checked.
- That two codes are never equal: [gift-card-vouchers](../unit/gift-card-vouchers.test.md) takes care of it.
