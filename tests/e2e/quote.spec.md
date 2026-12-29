# quote.spec.ts

**Test:** [quote.spec.ts](quote.spec.ts) · **Cases:** 4, each on desktop and mobile · **Mocks:** Photon and WhatsApp

Every case starts from `/it/preventivo`.

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  participant T as Test (Playwright)
  participant P as Quote page (real)
  participant PH as Photon (fake)
  participant WA as wa.me (fake)

  T->>P: fills in the fields, types "Como"
  P->>PH: searches "Como"
  PH-->>P: Como, Lombardia, Italia + coordinates
  T->>P: chooses the suggestion, menu option, privacy, submits
  P->>P: checks the fields and composes the message
  P->>WA: opens a new tab with the text
  WA-->>T: empty page
  T->>T: reads the message from the tab URL
```

## Cases

| Case | Action | Expected result |
| --- | --- | --- |
| an empty form is not submitted | click on Submit without filling anything in | error message; focus on the date; date and email with `aria-invalid="true"` |
| a complete request opens WhatsApp | private dinner, Giulia Bianchi, giulia@example.com, +41 79 123 45 67, 12 June 2027, 6 people, Como address chosen from the suggestions, first menu option, privacy accepted | new tab on `wa.me/<Marco's number>`; the message contains "Sono Giulia Bianchi", "una cena privata", "per circa 6 persone", "circa … km dalla sede" and the email; confirmation on the page |
| changing language keeps the fields | name Giulia, 12 people, then switches to English | `/en/quote` with the same two values |
| reloading starts with an empty form | name Giulia, then reloads | empty name |

All the validation rules are in [unit/quote-form](../unit/quote-form.test.md), the message text in [unit/quote-message](../unit/quote-message.test.md).

## What is not covered

- Events other than a private dinner (with a budget), multi-day events, services and menu.
- Sending by email, the alternative to WhatsApp.
- Arriving from a service page with the type already chosen (`?servizio=…`).
- Photon not responding.
