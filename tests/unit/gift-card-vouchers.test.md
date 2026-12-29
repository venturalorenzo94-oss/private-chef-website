# gift-card-vouchers.test.ts

**Test:** [gift-card-vouchers.test.ts](gift-card-vouchers.test.ts) · **Code under test:** [src/lib/gift-card-vouchers.ts](../../src/lib/gift-card-vouchers.ts), [src/lib/json-store.ts](../../src/lib/json-store.ts) · **Cases:** 13 · **Mocks:** store, email sending, clock, code generator

## What is checked

The gift card list, i.e. the source of truth for every issued code: the statuses, simultaneous requests and the rule that **each email is sent only once**.

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
stateDiagram-v2
  [*] --> pending: bank transfer order
  [*] --> paid: Stripe payment
  pending --> paid: markVoucherPaid
  paid --> redeemed: redeemVoucher
  redeemed --> paid: unredeemVoucher
```

## What is fake

| In production | In the test |
| --- | --- |
| Netlify Blobs | `memoryJsonStore()`; the first case also tries the file store, in a temporary folder deleted at the end |
| Resend | `send`, a fake function that counts the sends or fails |
| Current time | fixed dates, usually 20 December 2026 10:00 UTC |
| Random codes | real, except in the duplicate case, where `repeating(2)` produces `MR-AAAA-AAAA` twice |

## Starting data

Signature order for 2 people in Lugano, 260 CHF, from Luca Verdi to Giulia, delivery to the buyer. Test emails for luca@esempio.it (buyer) and marco@esempio.it (Marco).

## Cases

### Store with conditional writes

The `etag` is the hash of the value read: a value can be replaced only if nobody has changed it in the meantime. The same sequence runs on the in-memory store and on the file one.

| Step | Input | Expected output |
| --- | --- | --- |
| 1 | `create('voucher/A', { n: 1 })` | successful |
| 2 | `create('voucher/A', { n: 2 })` | `null`: it already exists |
| 3 | `get('voucher/A')` | `{ n: 1 }` and its etag |
| 4 | `replace` with `{ n: 3 }` and that etag | successful |
| 5 | `replace` with `{ n: 4 }` and the **same etag, now old** | `null`; the value stays `{ n: 3 }` |
| 6 | creates `stripe/cs_1`, then `list('voucher/')` | only `['voucher/A']` |
| 7 | `delete`, then `get` | `null` |

### List and statuses

**Bank transfer order: pending, then paid, used and valid again**

| Step | Input | Expected output |
| --- | --- | --- |
| order | `createPendingVoucher`, 20 December 2026 | `pending`, source `transfer`, expiry 20 December 2027, code `MR-XXXX-XXXX` |
| payment | `markVoucherPaid`, 22 December 2026 | `changed: true` |
| again | `markVoucherPaid`, another date | `changed: false`; the payment date stays 22 December |
| used | `redeemVoucher` | status `redeemed` |
| again | `redeemVoucher` | `changed: false` |
| undo | `unredeemVoucher` | status `paid`, use date removed |

| Case | Input | Expected output |
| --- | --- | --- |
| pending, cannot be marked as used | `redeemVoucher` on a `pending` gift card | `changed: false` |
| | `redeemVoucher` on `MR-NONE-XIST` | `null` |
| generates another code if one is already in use | two orders, each with a generator starting from `MR-AAAA-AAAA` | the first has that code, the second a different one; 2 gift cards in the list |
| a Stripe session always has the same gift card | `cs_1` twice in parallel, then a third time | always the same code; only 1 gift card after the first two |
| | `cs_2` | a different code |
| lists the newest first | orders of 1 and 15 December | the one of the 15th comes first |
| simultaneous changes are not lost | two parallel changes to the same record | both present |
| expiry (20 December 2027, 10:00) | 19 December 2027, 10:00 | expired? `false` |
| | 21 December 2027, 10:00 | `true` |

### Each email only once (`sendVoucherEmailsOnce`)

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  participant A as Request A
  participant B as Request B
  participant DB as memoryJsonStore (fake Blobs)
  participant S as send (fake Resend)

  Note over A,B: the same email, at the same moment
  A->>DB: claims the email "in progress"
  DB-->>A: successful
  B->>DB: claims the same email
  DB-->>B: already taken
  Note over B: skips it
  A->>S: sends (only once)
  A->>DB: marks the email as sent
```

| Case | Input | Expected output |
| --- | --- | --- |
| sent once, even simultaneously | two parallel sends | between them, one email to Luca and one to Marco |
| | a third send | `[]`; `send` called 2 times in all; `allEmailsSent` = `true` |
| if a send fails, it resumes from there | `send` fails for Marco | "Resend…" error; Luca marked as sent, Marco not; `allEmailsSent` = `false` |
| | new attempt, everything works | only the one to Marco is sent |
| send left "in progress" | email claimed at 10:00, new attempt after **1 minute** | `[]`: it may still be going out |
| | new attempt after the **timeout + 1 ms** (10 minutes) | the email to Luca is sent |
| delivery to the recipient | order to be delivered to Giulia, but only the emails to Luca and Marco | `allEmailsSent` = `false`: the one to Giulia is missing |

### Code typed by Marco (`normalizeVoucherCode`)

| Input | Expected output |
| --- | --- |
| `' mr-abcd-efgh '` | `MR-ABCD-EFGH` |
| `'abcdefgh'` | `MR-ABCD-EFGH` |
| `'ABCD EFGH'` | `MR-ABCD-EFGH` |
| `'xyz'` | `XYZ` (not a code: only uppercased) |

## What is not covered

- ⚠️ **Expired gift cards.** An expired gift card **can be marked as used**: `redeemVoucher` does not check the date. No test says whether this is intended.
- ⚠️ **Real Netlify Blobs** (`blobsJsonStore`): the test tries memory and files, not the store used in production.
- **A code with `MR` but without a hyphen:** `mrabcdefgh` becomes `MRABCDEFGH`, which matches no gift card.
- **Length of the timeout.** *Verified: raising it from 10 to 20 minutes, all tests pass*, because the test uses the constant from the code.
- **Too many conflicts in a row** (after 5 attempts the code gives up with an error) and a code already taken by another Stripe session.
- `deleteVoucher` and Marco's actions that use these functions.

Flows: [gift card by card](../../docs/flows/03-gift-card-card-payment.md), [management](../../docs/flows/05-gift-card-management.md).
