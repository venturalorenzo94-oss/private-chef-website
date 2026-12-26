# gift-card-limits.test.ts

**File:** [`tests/unit/gift-card-limits.test.ts`](../../tests/unit/gift-card-limits.test.ts) · **Moduli testati:** [`src/lib/gift-card-limits.ts`](../../src/lib/gift-card-limits.ts), [`src/lib/gift-card-antibot.ts`](../../src/lib/gift-card-antibot.ts)

## Scopo

Verifica le protezioni contro gli abusi: un ordine con bonifico non costa nulla a chi lo fa ma manda e-mail vere, quindi va limitato; la password di Marco non deve poter essere indovinata a forza di tentativi. I contatori usano un archivio in memoria (`memoryStore`).

## Casi

### Limite degli ordini con bonifico / TWINT

| Caso | Cosa verifica |
| --- | --- |
| al massimo 3 ordini al giorno dallo stesso indirizzo, di nuovo il giorno dopo | Dopo 3 ordini lo stesso IP riceve `ip-limit`; un altro IP può ancora ordinare; il giorno dopo il contatore riparte |
| al massimo 30 ordini al giorno in totale, anche da indirizzi diversi | Dopo 30 ordini da IP diversi arriva `daily-limit`, anche per una richiesta senza IP |
| un ordine rifiutato non consuma il limite | 5 tentativi dallo stesso IP contano solo i 3 accettati nel totale giornaliero |
| non salva l'indirizzo IP in chiaro | L'IP diventa un hash di 32 caratteri esadecimali che non contiene l'indirizzo e cambia con il segreto |

### Trappola anti-bot

| Caso | Cosa verifica |
| --- | --- |
| lascia passare chi compila il modulo normalmente | Campo nascosto vuoto e 45 secondi di compilazione → non è un bot |
| ferma chi compila il campo nascosto, chi invia in pochi istanti o senza tempo | Campo nascosto compilato, invio dopo meno di un secondo o modulo senza campi → bot |

### Limite delle password sbagliate di Marco

| Caso | Cosa verifica |
| --- | --- |
| dopo 5 errori dallo stesso indirizzo blocca per l'ora, non gli altri indirizzi | Al 6° tentativo l'IP è bloccato; un altro IP no; l'ora dopo il blocco finisce |
| blocca anche i tentativi da molti indirizzi diversi | Dopo 50 errori in un'ora da IP diversi il login è bloccato per tutti, anche senza IP |

## Dati usati

Date fisse (20 e 21 dicembre 2026; 10:15 e 11:00 per le ore), IP finti (`ip-a`, `ip-b`, `ip-0`…).

## Perché è importante

Senza limiti, uno script potrebbe creare centinaia di ordini e far arrivare e-mail a indirizzi di terzi, o provare password all'infinito. In produzione, se l'archivio dei contatori non risponde, gli ordini passano comunque (meglio un ordine in più che un cliente bloccato) mentre il login resta chiuso.
