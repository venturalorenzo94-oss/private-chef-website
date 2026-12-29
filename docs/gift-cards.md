# Gift cards

How gift card purchase, delivery and management work. The sequence diagrams are in the flows: [card](flows/03-gift-card-card-payment.md), [bank transfer / TWINT](flows/04-gift-card-bank-transfer.md), [management](flows/05-gift-card-management.md).

## In short

- The buyer chooses package (Essential, Signature, Prestige), number of people, dinner city and currency (€ or CHF). The amount is always recalculated on the server: price per person × people (`GIFT_CARD_PACKAGE_PRICES` in [`src/lib/gift-cards.ts`](../src/lib/gift-cards.ts)).
- Two payment methods:
  - **Card** (Stripe Checkout), active only if `STRIPE_SECRET_KEY` is set at build time. The gift card is sent by itself as soon as Stripe confirms the payment.
  - **Bank transfer / TWINT**: the buyer receives amount, payment reference (the code) and payment details by email; the gift card is sent when Marco confirms he received the payment.
- The gift card is a PDF with an `MR-XXXX-XXXX` code, valid for 12 months, sent to the buyer (or to the recipient) with a copy to Marco.

## Gift card list

Every issued gift card has a record on **Netlify Blobs** (`gift-cards` store, key `voucher/<code>`), shared by the two payment methods. The record contains order, status, dates and emails already sent. Code: [`src/lib/gift-card-vouchers.ts`](../src/lib/gift-card-vouchers.ts).

| Status | Meaning |
| --- | --- |
| `pending` | Bank transfer / TWINT order awaiting payment |
| `paid` | Paid and valid (or expired, if past the expiry date) |
| `redeemed` | Used: the dinner took place |

Writes are **conditional** (`onlyIfNew` / `onlyIfMatch` of Netlify Blobs): two simultaneous requests do not overwrite each other. The most important rule is built on this:

> **Each gift card email is sent only once.** Before sending it, the request "claims" it in the record, then sends it and marks it as sent. If the send fails the claim is removed and a new attempt restarts from there; a claim left halfway (interrupted request) expires after 10 minutes.

For gift cards paid by card, the `stripe/<session id>` → code link is written only once, so repeated Stripe events always find the same gift card. The code is also copied to the payment metadata (`voucher_code`), to search for it from the Stripe dashboard.

In development, without Netlify, the records end up in the `.gift-card-data/` folder (ignored by git).

## Flows

### Card (Stripe)

1. The form calls `startGiftCardCheckout` ([`src/app/actions/gift-card.ts`](../src/app/actions/gift-card.ts)), which creates the Checkout Session with the amount and the order metadata.
2. Stripe calls the webhook [`/api/stripe/webhook`](../src/app/api/stripe/webhook/route.ts) (`checkout.session.completed` or `checkout.session.async_payment_succeeded`). The signature is verified.
3. `fulfillGiftCard` ([`src/lib/gift-card-fulfillment.ts`](../src/lib/gift-card-fulfillment.ts)) creates the record (`paid`), generates the PDF and sends the emails. Any response other than 2xx makes Stripe repeat the event, without duplicates.

### Bank transfer / TWINT

1. `submitGiftCardOrder` ([`src/app/actions/gift-card-order.ts`](../src/app/actions/gift-card-order.ts)) checks the anti-bot trap and the daily limit (3 orders per IP, 30 in total), then creates the `pending` record.
2. The buyer receives the email with the payment details; Marco receives the summary with the link to the management page (`/it/gestione-gift-card?codice=…`). The link contains only the code, no personal data.
3. If the email to the buyer is not sent, the record is deleted. If only the one to Marco is not sent, the order stays valid and still appears on the management page.

## Management page (for Marco)

`/it/gestione-gift-card`, protected by a password (`GIFT_CARD_ADMIN_PASSWORD`). After login a cookie remembers it on that device for 90 days; "Esci da questo dispositivo" (log out of this device) deletes it. After 5 wrong passwords in an hour from one address (or 50 in total), login is blocked until the next hour.

From the page Marco can:

- **look up a code** (even written in lowercase or without `MR-`), for example at the dinner;
- **confirm a bank transfer / TWINT payment**: "Pagamento ricevuto: invia la gift card" (payment received: send the gift card);
- **send the missing emails**, if a send had failed;
- **mark a gift card as used** after the dinner (with a warning if it has expired) and undo it if done by mistake;
- **download the PDF** of a paid gift card;
- see **the list of all gift cards**, with those awaiting payment at the top.

The page exists only in Italian (`/en/...` returns 404), is not indexed and is never cached.

## CHF prices

Prices in francs are separate from those in euros, but **for now they are provisional and equal** (see the "TO CONFIRM WITH MARCO" comment in `src/lib/gift-cards.ts`). When Marco confirms them they must be updated in two places, which a test keeps aligned:

1. `GIFT_CARD_PACKAGE_PRICES` in `src/lib/gift-cards.ts`;
2. `priceChf` of the menus in `servicePage.menus.items` of the dictionaries (`it.ts` and `en.ts`). When the two figures differ, the Private dinner page shows both ("95 € · 90 CHF").

## Environment variables

Full, commented list in [`.env.example`](../.env.example).

| Variable | What it is for |
| --- | --- |
| `STRIPE_SECRET_KEY` | Card payment (without it, the card appears as "coming soon") |
| `STRIPE_WEBHOOK_SECRET` | Webhook signature verification |
| `RESEND_API_KEY`, `GIFT_CARD_EMAIL_FROM` | Sending emails (in development, without a key, they end up in `.gift-card-outbox/`) |
| `GIFT_CARD_SECRET` | Signature of Marco's cookie and hash of the IPs in the limits (≥ 32 characters) |
| `GIFT_CARD_ADMIN_PASSWORD` | Management page password |
| `GIFT_CARD_IBAN`, `GIFT_CARD_IBAN_HOLDER`, `GIFT_CARD_TWINT` | Details shown to those who pay by bank transfer / TWINT (optional) |
