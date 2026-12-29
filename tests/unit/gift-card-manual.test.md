# gift-card-manual.test.ts

**Test:** [gift-card-manual.test.ts](gift-card-manual.test.ts) · **Code under test:** [src/lib/gift-card-manual.ts](../../src/lib/gift-card-manual.ts), [src/lib/gift-card-admin-auth.ts](../../src/lib/gift-card-admin-auth.ts) · **Cases:** 7 · **Mocks:** environment variables only

## What is checked

The pieces of the bank transfer / TWINT path: the texts of the two emails (payment details to the buyer, notification to Marco) and Marco's access to the management page. **No email is sent**: the functions return the message and the test reads its text.

## What is fake

`GIFT_CARD_SECRET` and `GIFT_CARD_ADMIN_PASSWORD` are set with `vi.stubEnv` and restored after each case. Password and cookie are checked with real cryptography.

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  participant T as Test
  participant E as Environment variables (fake)
  participant A as gift-card-admin-auth (real)

  T->>E: GIFT_CARD_ADMIN_PASSWORD = "segreta"
  T->>A: adminCookieValue("segreta", secret)
  A-->>T: signed cookie value
  T->>A: isAdminCookie(value, secret)
  A->>E: reads the current password
  A->>A: recalculates the signature and compares it
  A-->>T: true
  T->>A: cookie made with "vecchia" or with another secret
  A-->>T: false
```

## Starting data

Gift card `MR-ABCD-EFGH`, valid until 20 December 2027: Signature for 3 people in Como, 390 €, from Luca Verdi (luca@esempio.it) to Giulia, "Buon compleanno!". Payment details: IBAN `CH93 0076 2011 6238 5295 7`, holder Marco Rossi, TWINT `+41 79 000 00 00`. The secret is 40 characters long.

## Cases

### Secret and links

| Case | Input | Expected output |
| --- | --- | --- |
| secret of at least 32 characters | `GIFT_CARD_SECRET` = `corto` | `orderSecret()` → `null` |
| | 40 characters | the secret itself |
| links with only the code, without personal data | `adminPagePath('MR-ABCD-EFGH')` | `/it/gestione-gift-card?codice=MR-ABCD-EFGH` |
| | `adminPagePath()` | `/it/gestione-gift-card` |
| | `pdfPath('MR-ABCD-EFGH')` | `/api/gift-card/pdf?codice=MR-ABCD-EFGH` |

### Marco's access

| Case | Configured password | Input | Expected output |
| --- | --- | --- | --- |
| checks password and cookie | `segreta` | password `segreta` | `true` |
| | `segreta` | password `sbagliata` | `false` |
| | `segreta` | cookie made with `segreta` and the right secret | `true` |
| | `segreta` | cookie made with `vecchia` | `false`: changing the password logs everyone out |
| | `segreta` | cookie signed with another secret | `false` |
| | `segreta` | no cookie | `false` |
| without a password nobody gets in | empty | empty password | `false` |
| | empty | cookie made with the empty password | `false` |

### Email texts

The emails are in Italian; the quoted phrases are the ones the test looks for.

| Case | Input | Expected output |
| --- | --- | --- |
| bank transfer details | order and all payment details | to `luca@esempio.it`; subject with the code; text with "Importo: 390 €" (amount), "Causale: MR-ABCD-EFGH" (payment reference), IBAN and TWINT |
| without configured payment details | no details | the text contains "Marco ti scriverà a breve" (Marco will write to you shortly) |
| | only the holder, without IBAN or TWINT | 2 lines: amount and payment reference (the holder alone is useless) |
| notification to Marco | order and link to the management page | subject with the code; text with the link, "Pacchetto: Signature" and "Messaggio: Buon compleanno!" |

## What is not covered

- ⚠️ **The full order flow** (`submitGiftCardOrder`): recording the gift card, sending the two emails, canceling the order if the first one fails, keeping it if only Marco's fails. No unit test runs it.
- ⚠️ **Marco's actions** (login, payment confirmation, used, undo) and **the PDF download**: these tests check how the cookie is verified, not that every action calls the check.
- **The recipient of the notification to Marco.** *Verified: sending it to another address, all tests pass.*
- **TWINT only, without an IBAN.** *Verified: if the payment details disappeared in that case, all tests would pass.*
- **The 32-character minimum** of the secret. *Verified: lowering it to 10, all tests pass.*
- Emails in English, delivery to the recipient, reading IBAN and TWINT from the environment variables.

Flows: [bank transfer](../../docs/flows/04-gift-card-bank-transfer.md), [management](../../docs/flows/05-gift-card-management.md).
