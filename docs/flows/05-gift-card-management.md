# 5. Gift card management (Marco)

The page [`/it/gestione-gift-card`](../../src/app/[lang]/gestione-gift-card/page.tsx) is reserved for Marco. From here he looks up a code (for example at the dinner), confirms bank transfer / TWINT payments, sends the missing emails, marks used gift cards and downloads the PDFs. It exists only in Italian, is not indexed and is never cached.

The diagrams give the page's texts in English; on the page they are in Italian.

## Login

The password (`GIFT_CARD_ADMIN_PASSWORD`) is entered once per device: a cookie signed with `GIFT_CARD_SECRET` remembers it for 90 days. The cookie does not contain the password, and changing the password or the secret logs out all devices.

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  autonumber
  actor M as Marco
  participant PG as Management page
  participant A as adminLogin (server action)
  participant L as Counters (Netlify Blobs)

  M->>PG: GET /it/gestione-gift-card?codice=MR-…
  PG->>PG: valid cookie? (isAdminCookie)
  PG-->>M: no → password form
  M->>A: password
  A->>L: too many errors from this IP (5/hour) or in total (50/hour)?
  alt blocked
    A-->>M: "Too many attempts… try again in an hour"
  else wrong password
    A->>L: counts the error
    A-->>M: "Wrong password."
  else right password
    A-->>M: Set-Cookie gift_card_admin (httpOnly, 90 days)
    PG-->>M: page reloaded with details and list
  end
```

## Payment confirmation

Each gift card email is sent **only once**: pressing the button again, reopening the link or two simultaneous requests do not repeat it. If a send fails, pressing again resumes from the missing emails.

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  autonumber
  actor M as Marco
  participant PG as Management page
  participant A as confirmGiftCardPayment
  participant DB as Gift card list (Netlify Blobs)
  participant RS as Resend

  M->>PG: "Payment received: send the gift card" + confirmation
  PG->>A: code (server action)
  A->>A: valid cookie for Marco?
  A->>DB: pending → paid (conditional write)
  A->>A: PDF and emails (buildGiftCardEmails)
  loop recipient (if requested), buyer, Marco
    A->>DB: email already sent or in progress?
    alt yes
      A->>A: skips
    else no
      A->>DB: claims the send ("sending:…", only if the record has not changed)
      A->>RS: sends the email with the PDF
      alt send successful
        A->>DB: marks "sent on …"
      else error
        A->>DB: removes the claim
        A-->>PG: "Operation failed"
      end
    end
  end
  A->>PG: refresh()
  PG-->>M: "Paid, valid" status with the sending dates
```

## Used gift card and PDF

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  autonumber
  actor M as Marco
  participant PG as Management page
  participant A as redeemGiftCard / unredeemGiftCard
  participant PDF as /api/gift-card/pdf
  participant DB as Gift card list

  M->>PG: looks up the code read out by the client (even lowercase or without "MR-")
  PG->>DB: get voucher/<code>
  PG-->>M: status, order data, emails sent, actions
  M->>A: "Mark as used" + confirmation (warning if expired)
  A->>DB: paid → redeemed
  A-->>M: "Used on …" and an undo button
  M->>PDF: "Download PDF"
  PDF->>PDF: valid cookie for Marco? gift card paid?
  PDF->>DB: get voucher/<code>
  PDF-->>M: gift-card-MR-….pdf (Cache-Control: private, no-store)
```

| Status (text on the page) | What the details show | Actions |
| --- | --- | --- |
| Awaiting payment ("In attesa di pagamento") | Order data | Payment received |
| Paid, valid ("Pagata, valida") | Payment date and email sending dates | Mark as used, Download PDF, Send the missing emails (if any) |
| Paid, but expired ("Pagata, ma scaduta") | As above | As above, with a warning before marking it as used |
| Used ("Usata il …") | Date of use | Undo "used", Download PDF |

Code: [`gift-card-admin.ts`](../../src/app/actions/gift-card-admin.ts) (actions), [`AdminForms.tsx`](../../src/components/gift-card/AdminForms.tsx) (forms), [`gift-card-admin-auth.ts`](../../src/lib/gift-card-admin-auth.ts) (password and cookie), [`pdf/route.ts`](../../src/app/api/gift-card/pdf/route.ts) (PDF).
