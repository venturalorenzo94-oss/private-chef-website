# gift-card-limits.test.ts

**Test:** [gift-card-limits.test.ts](gift-card-limits.test.ts) · **Code under test:** [src/lib/gift-card-limits.ts](../../src/lib/gift-card-limits.ts), [src/lib/gift-card-antibot.ts](../../src/lib/gift-card-antibot.ts) · **Cases:** 8 · **Mocks:** in-memory counters

## What is checked

The protections against abuse:

- **Bank transfer / TWINT orders:** they cost nothing to place but send real emails, so they are limited to 3 a day per IP address and 30 a day in total.
- **Marco's password:** 5 errors an hour per IP, 50 an hour in total.
- **Anti-bot trap:** a hidden field and a minimum fill time of 3 seconds.

## What is fake

| Real in production | In the test |
| --- | --- |
| Counters on Netlify Blobs | `memoryStore()`: an in-memory map, new for each case |
| Current time | fixed dates passed as a parameter |
| Hash of the visitor's IP | texts such as `'ip-a'`, `'ip-b'` |

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#faf7f2","fontFamily":"Jost, Futura, system-ui, sans-serif","fontSize":"15px","primaryColor":"#fffdf9","primaryBorderColor":"#b8860b","primaryTextColor":"#1a1a1a","secondaryColor":"#f2ece0","tertiaryColor":"#f2ece0","lineColor":"#b8860b","textColor":"#1a1a1a","clusterBkg":"#faf7f2","clusterBorder":"#e4dac8","edgeLabelBackground":"#faf7f2","actorBkg":"#fffdf9","actorBorder":"#b8860b","actorTextColor":"#1a1a1a","actorLineColor":"#e4dac8","signalColor":"#8f6a08","signalTextColor":"#1a1a1a","labelBoxBkgColor":"#f2ece0","labelBoxBorderColor":"#b8860b","labelTextColor":"#1a1a1a","loopTextColor":"#5c574f","noteBkgColor":"#f2ece0","noteBorderColor":"#e4dac8","noteTextColor":"#5c574f","activationBkgColor":"#f2ece0","activationBorderColor":"#b8860b","sequenceNumberColor":"#fffdf9"}}}%%
sequenceDiagram
  participant T as Test
  participant L as checkAndCountOrder (real)
  participant M as memoryStore (fake Netlify Blobs)

  T->>L: order from "ip-a", 20 Dec 2026
  L->>M: get(2026-12-20/all) and get(2026-12-20/ip/ip-a)
  M-->>L: day total and orders from "ip-a"
  alt ip-a already has 3 orders
    L-->>T: 'ip-limit' (no counter changes)
  else 30 orders in total
    L-->>T: 'daily-limit' (no counter changes)
  else can go through
    L->>M: set both counters, +1
    L-->>T: 'ok'
  end
```

The day (or the hour, for passwords) is part of the key: when it changes, the count restarts from zero.

## Cases

### Order limit (`checkAndCountOrder`)

| Case | Input, in sequence | Expected output |
| --- | --- | --- |
| at most 3 a day per address | 3 orders from `ip-a`, 20 December | `'ok'` every time |
| | 4th order from `ip-a`, 20 December | `'ip-limit'` |
| | order from `ip-b`, 20 December | `'ok'` |
| | order from `ip-a`, 21 December | `'ok'` |
| at most 30 a day in total | 30 orders from 30 different IPs | `'ok'` every time |
| | 31st from a new IP | `'daily-limit'` |
| | another one **without an IP** (`null`) | `'daily-limit'` |
| a rejected order does not count towards the limit | 5 orders from `ip-a` | the day's total counter is 3, not 5 |

### IP not stored in plain text (`ipKey`)

| Input | Expected output |
| --- | --- |
| `203.0.113.7`, secret `'segreto'` | 32 hexadecimal characters, which do not contain `203` |
| same IP, secret `'altro'` | a different hash |

### Anti-bot trap (`isLikelyBot`)

| Case | Hidden field | Fill time | Expected output |
| --- | --- | --- | --- |
| normal completion | empty | 45,000 ms | `false` (person) |
| hidden field filled in | `https://spam.example` | 45,000 ms | `true` (bot) |
| too fast | empty | 800 ms | `true` |
| missing fields | missing | missing | `true` |

### Password limit (`isLoginBlocked`, `countFailedLogin`)

| Case | Input, in sequence | Expected output |
| --- | --- | --- |
| 5 errors from the same address | before each of the 5 errors of `ip-a`, 10:15 | blocked? `false` |
| | after the 5th error, `ip-a` | `true` |
| | at the same moment, `ip-b` | `false` |
| | `ip-a` at 11:00 | `false` (new hour) |
| attempts from many addresses | 50 errors from 50 different IPs, then a new IP | `true` |
| | then a request without an IP | `true` |

## What is not covered

- ⚠️ **The limit values.** The tests use the constants from the code, so they follow them. *Verified: changing 3 to 4 orders, 30 to 31 or 5 to 6 errors, all tests pass.* The mechanism is guaranteed, not the value.
- ⚠️ **The 3-second threshold.** Only 0.8 and 45 seconds are tried. *Verified: lowering it to 1 second, all tests pass.*
- ⚠️ **Netlify Blobs not responding.** The code lets orders through but blocks Marco's login (`limitOrder`, `loginBlocked`): no test checks it.
- **Orders at the same instant:** the counters are not atomic and the limit can be slightly exceeded. It is a choice stated in the code, not tested.
- Reading the IP from the headers ([client-ip.ts](../../src/lib/client-ip.ts)).
