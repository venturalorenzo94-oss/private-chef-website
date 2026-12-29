# 3. Gift card paid by card (Stripe)

The buyer chooses the gift card on the site and pays on the Stripe Checkout page. When Stripe confirms the payment it calls the site's webhook, which records the gift card, generates the PDF and sends the emails.

> Card payment only appears if `STRIPE_SECRET_KEY` is set at build time; otherwise the card option is visible but marked "Coming soon" and payment is by bank transfer / TWINT ([flow 4](04-gift-card-bank-transfer.md)).

## Sequence

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  autonumber
  actor C as Buyer
  participant P as GiftCardPicker (browser)
  participant SA as submitGiftCardOrder<br/>→ startGiftCardCheckout
  participant ST as Stripe
  participant WH as /api/stripe/webhook
  participant F as fulfillGiftCard
  participant DB as Netlify Blobs
  participant RS as Resend

  C->>P: package, people, city, details, "Card"
  P->>SA: form submission (server action)
  SA->>SA: isLikelyBot(), parseGiftCardOrder()<br/>amount = price per person × people
  SA->>ST: checkout.sessions.create(amount, order metadata)
  ST-->>SA: URL of the payment page
  SA-->>C: redirect to Stripe Checkout
  C->>ST: pays (card, Apple Pay, Google Pay)
  ST-->>C: redirect to /it/gift-card?acquisto=ok
  Note over C: "Thank you, payment received!"

  ST->>WH: POST checkout.session.completed (signed)
  WH->>WH: signature verification (STRIPE_WEBHOOK_SECRET)
  WH->>F: paid session
  F->>DB: create stripe/<session> → code (only if new)
  F->>DB: create voucher/<code> (status: paid)
  F->>ST: copies the code to the payment metadata
  F->>F: gift card PDF (pdf-lib)
  loop for each email: recipient (if requested), buyer, Marco
    F->>DB: claims the send (conditional write)
    F->>RS: sends the email with the PDF
    F->>DB: marks the email as sent
  end
  WH-->>ST: 200 { result: "sent" }
```

### If something goes wrong

- **Invalid signature**: 400 response, no delivery.
- **Error during delivery** (e.g. Resend not responding): 500 response and Stripe repeats the event, for up to 3 days. The new attempt finds the same gift card and sends only the missing emails.
- **Duplicate or simultaneous events**: the session → code link is written only once, and each email is "claimed" before sending, so none is sent twice.
- **Delayed payment methods**: `checkout.session.completed` arrives with the payment not yet successful and is ignored; delivery starts with `checkout.session.async_payment_succeeded`.
- **Missing emails**: Marco can also send them from the [management page](05-gift-card-management.md) ("Invia le e-mail mancanti", send the missing emails).

Code: [`gift-card.ts`](../../src/app/actions/gift-card.ts) (payment session), [`route.ts`](../../src/app/api/stripe/webhook/route.ts) (webhook), [`gift-card-fulfillment.ts`](../../src/lib/gift-card-fulfillment.ts) (delivery), [`gift-card-vouchers.ts`](../../src/lib/gift-card-vouchers.ts) (list and one-time sending).

## In practice

Next to the form, the gift card preview updates while filling it in. The total is the package price per person times the number of people.

The emails sent after payment are the same as in the [bank transfer flow](04-gift-card-bank-transfer.md#in-practice), with the PDF attached; in Marco's copy the reference is the id of the Stripe payment.
