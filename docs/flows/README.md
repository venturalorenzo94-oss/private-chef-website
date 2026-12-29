# Flows

Each flow has a sequence diagram (Mermaid, displayed directly by GitHub and VS Code) with the site's colors and fonts.

| # | Flow | Who | In short |
| --- | --- | --- | --- |
| 1 | [Navigation and languages](01-navigation.md) | Visitor | Redirect of `/` based on language, IT / EN switch, main pages |
| 2 | [Quote request](02-quote.md) | Visitor | Guided form → message already written on WhatsApp or email |
| 3 | [Gift card by card](03-gift-card-card-payment.md) | Buyer, Stripe | Stripe Checkout → webhook → gift card and PDF by email |
| 4 | [Gift card by bank transfer / TWINT](04-gift-card-bank-transfer.md) | Buyer, Marco | Order → payment details by email → Marco confirms |
| 5 | [Gift card management](05-gift-card-management.md) | Marco | Login, payment confirmation, used gift cards, PDF |

Texts the site shows only in Italian are quoted as they are, with the English meaning where needed.
