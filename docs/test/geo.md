# geo.test.ts

**File:** [`tests/unit/geo.test.ts`](../../tests/unit/geo.test.ts) · **Modulo testato:** [`src/lib/geo.ts`](../../src/lib/geo.ts)

## Scopo

Verifica le funzioni geografiche usate dai campi indirizzo (preventivo, gift card, stima della trasferta): il calcolo della distanza dalla sede di Chiasso, il suo formato e la lettura delle risposte di Photon, il servizio che suggerisce gli indirizzi.

## Casi

| Gruppo | Caso | Cosa verifica |
| --- | --- | --- |
| `distanceKm` | è zero per lo stesso punto | Due coordinate uguali danno 0 km |
| | Milano–Roma ≈ 477 km in linea d'aria | La formula dell'emisenoverso dà un valore realistico (tra 470 e 485 km) |
| | è simmetrica | La distanza A→B è uguale a B→A |
| `formatDistanceKm` | un decimale sotto i 10 km e nessuno oltre | `3.456` → «3,5» in italiano, `123.6` → «124» in inglese |
| `parsePhotonResponse` | estrae etichette e coordinate, scarta duplicati e risultati senza coordinate | Da un GeoJSON di Photon ricava `id`, riga principale (nome), riga secondaria (via, CAP, città, regione, paese) e posizione; i doppioni e i risultati senza `geometry` spariscono |
| | usa via e civico quando manca il nome | Un indirizzo senza nome mostra «Via Roma 1» come riga principale |
| | lista vuota per risposte non valide | `null` o un oggetto senza `features` non fanno fallire il campo |

## Perché è importante

- La distanza decide cose visibili a chi compra: l'avviso di supplemento oltre i 40 km e il blocco degli ordini di gift card oltre i 100 km (che il server ricontrolla con la stessa funzione).
- Photon è un servizio esterno: se la risposta cambia forma o è vuota, il campo deve continuare a funzionare senza errori.
