# gift-card.spec.ts

**Test:** [gift-card.spec.ts](gift-card.spec.ts) · **Cases:** 6, each on desktop and mobile · **Mocks:** Photon, page clock; server without keys

Every case starts from `/it/gift-card` with the clock controlled by the test: the form rejects submissions made in under 3 seconds, and instead of waiting the time is moved forward by 5 seconds.

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  participant T as Test (Playwright)
  participant P as Gift card page (real)
  participant PH as Photon (fake)
  participant S as submitGiftCardOrder (real, without keys)

  T->>P: 4 people, names, email
  T->>P: types "Como"
  P->>PH: searches "Como"
  PH-->>P: Como + coordinates
  T->>P: chooses Como, clock +5 seconds, submits
  P->>S: bank transfer order
  alt trap field filled in
    S-->>P: 'invalid'
  else GIFT_CARD_SECRET missing
    S-->>P: 'unavailable'
  end
  P-->>T: message on the page
```

## Cases

"Complete order" means: Essential, 4 people, Luca Verdi, luca@example.com, for Anna Neri, Como, bank transfer.

| Case | Action | Expected result |
| --- | --- | --- |
| the total follows package, people and currency | no number of people | prompt to enter it |
| | 4 people | "× 4" and the Essential total (380) |
| | chooses Signature | the Signature total (520) |
| | switches to francs | "CHF" appears |
| without Stripe, card is disabled | opens the page | card disabled with "Presto disponibile" (coming soon); bank transfer already chosen; bank transfer order button |
| the city must be chosen from the suggestions | types "Città che non esiste" (a city that does not exist) and submits | error hint, field with `aria-invalid="true"` |
| surcharge and cities outside the area | chooses Milan (43 km) | surcharge warning, button enabled |
| | chooses Rome (518 km) | area not served message, button disabled |
| without server configuration | complete order, +5 seconds, submits | "unavailable" message; the buyer's name stays filled in |
| an automated submission is rejected | complete order plus the hidden field filled in | "invalid" message |

The expected totals are calculated with `giftCardAmount`, the same function as the site: the right prices are checked in [unit/gift-cards](../unit/gift-cards.test.md).

## What is not covered

- ⚠️ **A successful order.** Without keys the server stops before recording the order: payment details, emails, daily limit and confirmation are never tried in the browser.
- ⚠️ **Card payment and Marco's management page.**
- The amount in francs (the test only checks that "CHF" appears) and the Prestige package.
- Direct delivery to the recipient, the gift card preview and the English version.
- Submitting in under 3 seconds: only the hidden field is tried here.
