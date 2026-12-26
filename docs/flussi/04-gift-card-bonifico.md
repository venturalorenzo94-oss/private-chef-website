# 4. Gift card pagata con bonifico o TWINT

Chi compra ordina sul sito e riceve via e-mail i dati per il pagamento, con il codice della gift card come causale. Marco riceve un'e-mail con il link alla pagina di gestione; quando vede arrivare il pagamento lo conferma e la gift card parte in automatico ([flusso 5](05-gestione-gift-card.md)).

## Sequenza dell'ordine

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  autonumber
  actor C as Chi compra
  participant P as GiftCardPicker (browser)
  participant PH as Photon
  participant SA as submitGiftCardOrder
  participant L as Limiti (Netlify Blobs)
  participant DB as Elenco gift card (Netlify Blobs)
  participant RS as Resend
  actor M as Marco

  C->>P: sceglie pacchetto e persone
  P-->>C: totale e anteprima aggiornati
  C->>P: scrive la città
  P->>PH: suggerimenti (solo città)
  PH-->>P: città con coordinate
  P-->>C: distanza da Chiasso: oltre 100 km ordine bloccato
  C->>P: «Ordina e ricevi i dati di pagamento»
  P->>SA: modulo + campo trappola + tempo di compilazione
  SA->>SA: isLikelyBot(): trappola compilata o meno di 3 s → nessun effetto
  SA->>SA: parseGiftCardOrder(): campi, città entro 100 km,<br/>importo ricalcolato
  SA->>L: limite giornaliero (3 per IP, 30 in totale)
  alt limite superato
    SA-->>C: «Per oggi non è possibile fare altri ordini…»
  else ok
    SA->>DB: create voucher/<codice> (status: pending)
    SA->>RS: e-mail a chi compra: importo, causale, IBAN, TWINT
    alt e-mail non inviata
      SA->>DB: cancella il record
      SA-->>C: «Il pagamento non è disponibile in questo momento…»
    else inviata
      SA->>RS: e-mail a Marco con riepilogo e link<br/>/it/gestione-gift-card?codice=…
      Note over SA,RS: se questa fallisce l'ordine resta valido<br/>e compare nella pagina di gestione
      SA-->>C: «Ordine ricevuto!» con gli stessi dati di pagamento
      RS-->>M: e-mail «Nuovo ordine gift card da pagare»
    end
  end
```

Codice: [`gift-card-order.ts`](../../src/app/actions/gift-card-order.ts) (ordine), [`gift-card-manual.ts`](../../src/lib/gift-card-manual.ts) (testi delle e-mail), [`gift-card-limits.ts`](../../src/lib/gift-card-limits.ts) e [`gift-card-antibot.ts`](../../src/lib/gift-card-antibot.ts) (protezioni), [`gift-card-vouchers.ts`](../../src/lib/gift-card-vouchers.ts) (elenco).

## In pratica

Il link nell'e-mail a Marco porta alla scheda della gift card nella pagina di gestione e contiene solo il codice, nessun dato personale.

Quando Marco conferma il pagamento partono le e-mail con il PDF allegato: a chi compra (o a chi riceve la gift card, se richiesto, con una copia a chi compra) e una copia a Marco.
