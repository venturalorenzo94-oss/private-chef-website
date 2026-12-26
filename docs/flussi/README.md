# Flussi

Ogni flusso ha un diagramma di sequenza (Mermaid, visualizzato direttamente da GitHub e da VS Code) con i colori e i caratteri del sito.

| # | Flusso | Chi | In breve |
| --- | --- | --- | --- |
| 1 | [Navigazione e lingue](01-navigazione.md) | Visitatore | Redirect di `/` in base alla lingua, cambio IT / EN, pagine principali |
| 2 | [Richiesta di preventivo](02-preventivo.md) | Visitatore | Modulo guidato → messaggio già scritto su WhatsApp o e-mail |
| 3 | [Gift card con carta](03-gift-card-carta.md) | Chi compra, Stripe | Stripe Checkout → webhook → gift card e PDF via e-mail |
| 4 | [Gift card con bonifico / TWINT](04-gift-card-bonifico.md) | Chi compra, Marco | Ordine → dati di pagamento via e-mail → Marco conferma |
| 5 | [Gestione delle gift card](05-gestione-gift-card.md) | Marco | Accesso, conferma pagamenti, gift card usate, PDF |
