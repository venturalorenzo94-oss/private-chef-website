# gift-card-fulfillment.test.ts

**Test:** [gift-card-fulfillment.test.ts](gift-card-fulfillment.test.ts) · **Code under test:** [src/lib/gift-card-fulfillment.ts](../../src/lib/gift-card-fulfillment.ts), [src/lib/gift-card-pdf.ts](../../src/lib/gift-card-pdf.ts) · **Cases:** 9 · **Mocks:** store, Stripe, Resend, logo, clock

## What is checked

What happens after a card payment: the gift card is created, the PDF is generated and the emails are sent. Whoever pays must receive it **only once**, even if Stripe repeats the event or a send fails.

## What is fake

`fakeDeps()` creates fake dependencies, new for each case. Everything else is real, including the PDF and the email logic.

| In production | In the test | What it lets the test check |
| --- | --- | --- |
| Netlify Blobs | `memoryJsonStore()` | the saved gift cards |
| Stripe: code copied onto the payment | `tagged` object | which code ended up on `pi_test_123` |
| Resend | `sendEmail` that adds to a `sent` array, or fails if the test asks for it (`failOn`) | recipients, texts, attachments, order |
| Logo | none (`undefined`) | |
| Current time | 19 November 2026, 10:00 UTC | exact dates |

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  participant T as Test
  participant F as fulfillGiftCard (real)
  participant DB as memoryJsonStore (fake Blobs)
  participant ST as tagPayment (fake Stripe)
  participant RS as sendEmail (fake Resend)

  T->>F: paid session cs_test_123
  F->>DB: finds or creates the gift card of the session
  DB-->>F: record with code MR-…
  alt emails already sent
    F-->>T: 'already-sent'
  else to be delivered
    F->>ST: code onto pi_test_123
    Note over F,ST: if it fails, log the error and continue
    F->>F: generates the PDF and the texts (real)
    loop recipient (if requested), buyer, Marco
      F->>DB: marks the email "in progress"
      F->>RS: sends
      alt send successful
        F->>DB: marks the email as sent
      else send failed
        F->>DB: removes the mark
        F-->>T: error (Stripe will retry)
      end
    end
    F-->>T: 'sent'
  end
```

## Starting data

Essential order for 3 people, "Casa a Como", 285 € (28500 cents), from Luca Verdi (luca@esempio.it) to Giulia Bianchi, message "Buon compleanno! 🎉", delivery to the buyer, Italian. Session `cs_test_123` with status `paid`, payment `pi_test_123`.

## Cases

### `fulfillGiftCard`

**Sends the gift card to the buyer and the notification to Marco**

- **Input:** the starting session.
- **Expected output:** `'sent'`, and also:

| Where | What is checked |
| --- | --- |
| Record | status `paid`, source `stripe`, reference `cs_test_123`, expiry 19 November 2027, email to the buyer marked at 10:00 on 19 November 2026 |
| Stripe | the same code copied onto `pi_test_123` |
| Emails sent | two, in order: luca@esempio.it, chef@example.com |
| Email to the buyer | contains "Cena per 3 persone · Essential · Casa a Como · 285 €" and the code; attachment `gift-card-<code>.pdf` |
| Email to Marco | code in the subject; text with "Persone: 3" (people), "Pacchetto: Essential" (package), "Luogo: Casa a Como" (location) |

**Delivery to the recipient: three emails, amount in the session currency**

- **Input:** delivery to giulia@esempio.it, English, 300 CHF.
- **Expected output:** three emails, in order: Giulia, Luca, Marco. Subject for Giulia: "Luca Verdi has given you a chef’s dinner". The text for Marco contains "CHF 300".

| Case | Input | Expected output |
| --- | --- | --- |
| is idempotent | the same session twice in a row | the second time `'already-sent'`; 2 emails in all |
| two simultaneous events | the same session twice in parallel | only 1 gift card; 2 emails, one each |
| after an error, retries only the missing emails | 1st time: the email to Marco fails | "send failed" error |
| | 2nd time: everything works | `'sent'`; only the email to Marco is sent (2 in all); same code |
| delivery continues if the code cannot be copied to Stripe | `tagPayment` throws "Stripe unreachable" | `'sent'`, 2 emails |
| ignores what must not be delivered | status `unpaid` | `'not-paid'`, no emails |
| | empty metadata | `'not-a-gift-card'`, no emails |

### PDF

| Case | Input | Expected output |
| --- | --- | --- |
| `createVoucherPdf` with unprintable characters | recipient "Анна 🎉", 300-character message | no errors; the file starts with `%PDF-` |
| `buildVoucherPdf` with a package | the starting order | 2 pages; the first 595 points wide, with the proportions of the artwork (945×623) |
| `buildVoucherPdf` without a package (old orders) | the same order with `package: null` | 1 page |

## What is not covered

- ⚠️ **The content of the PDF.** Only format, number of pages and sizes are checked. *Verified: printing a wrong code, all tests pass.* The look must be checked by eye.
- ⚠️ **The attachment for the recipient and for Marco.** *Verified: removing it from either email, all tests pass.* It is only checked for the buyer.
- **Amount taken from the Stripe session.** The name of the second case promises it, but in the test session and order have the same amount and currency. *Verified: using those of the order, all tests pass.*
- Logo present, session without amount or currency, full text of the emails.
- Real Stripe, Resend and Netlify Blobs: they must be tried by hand with the test keys ([deploy](../../docs/deploy.md)).

This function is called by the [webhook](stripe-webhook.test.md). Flow: [gift card by card](../../docs/flows/03-gift-card-card-payment.md).
