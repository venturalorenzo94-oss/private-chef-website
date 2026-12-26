# travel-fee.test.ts

**File:** [`tests/unit/travel-fee.test.ts`](../../tests/unit/travel-fee.test.ts) · **Modulo testato:** [`src/lib/travel-fee.ts`](../../src/lib/travel-fee.ts)

## Scopo

Verifica il calcolo del costo di trasferta a fasce di distanza (es. fino a 20 km gratis, fino a 50 km 30 €…). Le tariffe vere non sono ancora definite, quindi il test controlla anche che, finché mancano, non venga mostrato nessun importo.

## Casi

| Caso | Cosa verifica |
| --- | --- |
| senza tariffe definite non calcola nulla | `TRAVEL_FEE_TIERS` è vuoto e `travelFee(35)` restituisce `null`: la pagina non mostra cifre inventate |
| usa la prima fascia che comprende la distanza, limiti inclusi | Con fasce di prova (20 / 50 / 100 km): 0 e 20 km → 0, 20,1 km → 30, 100 km → 60 |
| oltre l'ultima fascia o con distanze non valide restituisce `null` | 140 km, distanze negative e `NaN` non producono un prezzo |

## Dati usati

Fasce di prova definite nel test (`{ upToKm: 20, fee: 0 }`, `{ upToKm: 50, fee: 30 }`, `{ upToKm: 100, fee: 60 }`), passate come secondo parametro di `travelFee`.

## Perché è importante

Quando Marco fornirà le tariffe basterà compilare `TRAVEL_FEE_TIERS`: la logica dei limiti (inclusi, e cosa succede oltre l'ultima fascia) è già verificata. Il primo caso andrà aggiornato in quel momento.
