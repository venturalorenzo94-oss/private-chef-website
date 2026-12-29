# 4. Gift card paid by bank transfer or TWINT

The buyer orders on the site and receives the payment details by email, with the gift card code as the payment reference. Marco receives an email with the link to the management page; when he sees the payment arrive he confirms it and the gift card is sent automatically ([flow 5](05-gift-card-management.md)).

## Order sequence

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  autonumber
  actor C as Buyer
  participant P as GiftCardPicker (browser)
  participant PH as Photon
  participant SA as submitGiftCardOrder
  participant L as Limits (Netlify Blobs)
  participant DB as Gift card list (Netlify Blobs)
  participant RS as Resend
  actor M as Marco

  C->>P: chooses package and people
  P-->>C: total and preview updated
  C->>P: types the city
  P->>PH: suggestions (cities only)
  PH-->>P: cities with coordinates
  P-->>C: distance from Chiasso: beyond 100 km order blocked
  C->>P: "Order and receive the payment details"
  P->>SA: form + trap field + fill time
  SA->>SA: isLikelyBot(): trap filled in or under 3 s → no effect
  SA->>SA: parseGiftCardOrder(): fields, city within 100 km,<br/>amount recalculated
  SA->>L: daily limit (3 per IP, 30 in total)
  alt limit exceeded
    SA-->>C: "No more orders can be placed today…"
  else ok
    SA->>DB: create voucher/<code> (status: pending)
    SA->>RS: email to the buyer: amount, reference, IBAN, TWINT
    alt email not sent
      SA->>DB: deletes the record
      SA-->>C: "Payment is not available right now…"
    else sent
      SA->>RS: email to Marco with summary and link<br/>/it/gestione-gift-card?codice=…
      Note over SA,RS: if this one fails the order stays valid<br/>and appears on the management page
      SA-->>C: "Order received!" with the same payment details
      RS-->>M: "New gift card order to be paid" email
    end
  end
```

Code: [`gift-card-order.ts`](../../src/app/actions/gift-card-order.ts) (order), [`gift-card-manual.ts`](../../src/lib/gift-card-manual.ts) (email texts), [`gift-card-limits.ts`](../../src/lib/gift-card-limits.ts) and [`gift-card-antibot.ts`](../../src/lib/gift-card-antibot.ts) (protections), [`gift-card-vouchers.ts`](../../src/lib/gift-card-vouchers.ts) (list).

## In practice

The link in the email to Marco leads to the gift card's details on the management page and contains only the code, no personal data.

When Marco confirms the payment, the emails with the PDF attached are sent: to the buyer (or to the gift card's recipient, if requested, with a copy to the buyer) and a copy to Marco.
