# quote-message.test.ts

**Test:** [quote-message.test.ts](quote-message.test.ts) · **Code under test:** [src/lib/quote-message.ts](../../src/lib/quote-message.ts), [src/lib/whatsapp.ts](../../src/lib/whatsapp.ts) · **Cases:** 10 · **Mocks:** none

## What is checked

`composeQuoteMessage(data, phrases, language)` turns the Quote form into the message the client sends to Marco. The phrases come from the site's **real dictionaries**: if a text shown here changes, the test must be updated. The Italian messages below are quoted as the site writes them.

## Starting data

`minimal`: Giulia Bianchi, giulia@esempio.it, "sabato 12 giugno 2027" (Saturday 12 June 2027), 80 people. Everything else is empty. Choices are indices into the form options: for example event type `2` is a wedding.

## Cases

### Full message, compared word for word

**With only the required fields produces a short, complete message**

- **Input:** `minimal`, Italian.
- **Expected output:**

> Ciao Marco! Sono Giulia Bianchi e vorrei un preventivo per un evento sabato 12 giugno 2027, per circa 80 persone.
>
> Puoi ricontattarmi a giulia@esempio.it. Grazie e a presto!

**Works all fields into conversational sentences**

- **Input:** `minimal` plus these fields:

| Field | Value | What it puts to the test |
| --- | --- | --- |
| phone | 333 1234567 | |
| event type | `2` (wedding) | |
| budget | `90 € a persona.` | the final period must not be doubled |
| venue | `0` (I already have one), Villa Necchi, Milano | |
| distance | 47.2 km | rounded to 47 |
| services | catering, sommelier, DJ | list joined with "e" (and) |
| menu | `1`, `2`, `4` | seafood, vegetable and "to be decided together" |
| allergies | un ospite celiaco (a coeliac guest) | |
| notes | Vorremmo un aperitivo in giardino. | |
| source | `0` and `6` ("Other": una fiera, a fair) | "Other" becomes the written text |

- **Expected output:**

> Ciao Marco! Sono Giulia Bianchi e vorrei un preventivo per un matrimonio sabato 12 giugno 2027, per circa 80 persone. Come budget pensavo a 90 € a persona.
>
> L’evento sarà presso Villa Necchi, Milano (circa 47 km dalla sede, Chiasso).
>
> Mi servirebbero questi servizi: catering, sommelier e DJ. Per il menù mi piacerebbe una proposta di mare o vegetale, ma possiamo definirlo insieme. Da segnalare per allergie e intolleranze: un ospite celiaco.
>
> Aggiungo qualche dettaglio: Vorremmo un aperitivo in giardino.
>
> Ti ho conosciuto tramite Instagram e una fiera. Puoi ricontattarmi a giulia@esempio.it o al 333 1234567. Grazie e a presto!

### Message checked only in part

Here the test checks that the text **contains** the phrase, not the whole message.

| Case | Input (besides `minimal`) | The message contains |
| --- | --- | --- |
| menu option with the price per person | event `0`; menu option "Menù 6 portate", 120, "€ / CHF"; sommelier service | "per una cena privata" and "Come formula mi interessa il menù 6 portate (120 € / CHF a persona). Mi servirebbero questi servizi: sommelier." |
| date range, Italian | event `2`, end "lunedì 14 giugno 2027" | "per un matrimonio dal sabato 12 giugno 2027 al lunedì 14 giugno 2027, per circa 80 persone." |
| date range, English | from "Saturday 12 June 2027" to "Monday 14 June 2027" | "from Saturday 12 June 2027 to Monday 14 June 2027, for about 80 guests." |
| venue without an address | English, venue `1`, **1** person | "for about 1 guest." (singular) and "I don’t have a venue yet" |
| "Da definire insieme" on its own | menu `4` | "Il menù mi piacerebbe definirlo insieme." |

The 120 price is test data, not a site price.

### Phrases aligned with the form options (one case per language)

- **Input:** the Italian dictionary, then the English one.
- **Expected output:** for event type, venue, menu and source, as many phrases as there are form options. This matters because phrases and options are linked only by position. The test counts the items: two **swapped** phrases would go unnoticed.

### Helper functions

| Function | Input | Expected output |
| --- | --- | --- |
| `lowerFirst` | `'Personale per il servizio'` | `'personale per il servizio'` |
| `lowerFirst` | `'DJ'` | `'DJ'` (acronyms stay as they are) |
| `whatsappUrl` | `'+39 000 000 0000'` | `https://wa.me/390000000000` |
| `whatsappUrl` | same number, text `Ciao & *grazie*` and a line break | `https://wa.me/390000000000?text=Ciao%20%26%20*grazie*%0A` |

## What is not covered

- ⚠️ **"Other" event type with free text.** *Verified: if the text written by the client is lost, all tests pass.*
- **The full English message:** in English only some phrases are checked.
- Venue `0` without an address, venue `2` ("still to be confirmed") and an address without a distance.
- Menu with only preferences, without "to be decided together".
- Sending by email, the alternative to WhatsApp, and the draft saved on a language change (`quote-draft.ts`).
