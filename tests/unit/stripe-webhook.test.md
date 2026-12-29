# stripe-webhook.test.ts

**Test:** [stripe-webhook.test.ts](stripe-webhook.test.ts) · **Code under test:** [src/app/api/stripe/webhook/route.ts](../../src/app/api/stripe/webhook/route.ts) · **Cases:** 4 · **Mocks:** gift card delivery, Stripe keys

## What is checked

The entry point for payment notifications: the `POST /api/stripe/webhook` route. The response code decides what Stripe does: with 2xx it considers the event delivered, with anything else it repeats it later.

## What is real and what is fake

| Piece | In the test |
| --- | --- |
| Signature verification | **real**: the Stripe library signs the request and the route checks it, without network |
| `fulfillGiftCard` (creates the gift card and sends the emails) | **fake** (`vi.fn`): answers `'sent'` and records how it was called |
| Keys | `STRIPE_SECRET_KEY` = `sk_test_dummy`, `STRIPE_WEBHOOK_SECRET` = `whsec_test_secret` |

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  participant T as Test (in place of Stripe)
  participant R as POST /api/stripe/webhook (real)
  participant S as Stripe library (real)
  participant F as fulfillGiftCard (fake)

  T->>R: JSON event with signature
  R->>S: constructEvent(body, signature, secret)
  alt invalid signature
    S-->>R: error
    R-->>T: 400, delivery not called
  else event of another type
    S-->>R: event
    R-->>T: 204, delivery not called
  else payment completed
    S-->>R: event
    R->>F: session data
    alt delivery successful
      F-->>R: 'sent'
      R-->>T: 200
    else delivery failed
      F-->>R: "Resend down" error
      R-->>T: 500, Stripe will retry
    end
  end
```

## Starting data

`checkout.session.completed` event with session `cs_test_1`, status `paid`, payment `pi_test_1`, amount 17000 (170, without a currency). The metadata (`gift_card: 'dinner-2'`) is not that of a real order: it does not matter, because the delivery is fake.

## Cases

| Case | Input | Expected response | Delivery |
| --- | --- | --- | --- |
| rejects invalid signatures | event signed with another secret (`whsec_altro`) | 400 | not called |
| delivers the gift card for a completed payment | correctly signed event | 200 | called with `id: 'cs_test_1'`, `paymentStatus: 'paid'`, `paymentIntentId: 'pi_test_1'` |
| ignores other events | same event, type `customer.created` | 204 | not called |
| returns 500 if delivery fails | correctly signed event; the fake delivery throws "Resend down" | 500 | failed |

## What is not covered

- ⚠️ **Payments with delayed confirmation** (`checkout.session.async_payment_succeeded`). *Verified: if they stop being handled, all tests pass*, and whoever pays this way would receive nothing.
- ⚠️ **Missing keys.** The route returns 500, so Stripe retries. *Verified: returning 200, and so losing the gift cards, all tests pass.*
- **Amount, currency and metadata** passed to the delivery: the test only checks the three fields shown above.
- A request without a signature (only in the [smoke test](../smoke/site.test.md)) and `payment_intent` received as an object.
- Route and delivery **together**: they are tested separately. Delivery is in [gift-card-fulfillment](gift-card-fulfillment.test.md).

Flow: [gift card by card](../../docs/flows/03-gift-card-card-payment.md).
