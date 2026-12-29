# geo.test.ts (property-based)

**Test:** [geo.test.ts](geo.test.ts) · **Code under test:** [geo.ts](../../src/lib/geo.ts), [travel-fee.ts](../../src/lib/travel-fee.ts), [whatsapp.ts](../../src/lib/whatsapp.ts) · **Cases:** 6 · **Mocks:** none

Each case is a rule tried on 100 random inputs per run. How it works, and what happens when it fails: [test README](../README.md#property-based-tests).

## Generated inputs

| Name | Values |
| --- | --- |
| Point | latitude between -90 and 90, longitude between -180 and 180 |
| Tiers | from 1 to 6, different limits between 1 and 300 km, surcharges between 0 and 200, both increasing |
| Text | at least one character of any kind, including emoji and accented letters |

## Cases

| Rule | Input | Expected result |
| --- | --- | --- |
| `distanceKm`: zero from a point to itself, does not depend on direction | 2 points | distance from a to a ≈ 0; from a to b equal to from b to a (6 decimals) |
| `distanceKm`: between 0 and half the Earth's circumference | 2 points | between 0 and about 20,015 km |
| `distanceKm`: going through a third point is never shorter | 3 points a, b, c | a→c ≤ a→b + b→c, with one meter of tolerance |
| `travelFee`: farther away never costs less | tiers, 2 distances between 0 and 300 km | the surcharge of the farther one is ≥ the other; if the nearer one is already `null`, so is the farther one |
| `travelFee`: an amount exactly up to the last tier | tiers, distance between 0 and 400 km | `null` if and only if the distance exceeds the last limit |
| `whatsappUrl`: the message arrives unchanged | number `+41 79 000 00 00`, random text | path `/41790000000`; the text read back from the link equals the original |

## Why one meter of tolerance

With nearly antipodal points, decimal rounding shifts the distance by a few centimeters (7 cm at most observed). With the previous tolerance, one millimeter, the case "going through a third point is never shorter" failed about 8% of the time without an error in the code. With one meter it never failed in 3,000 runs.

## What is not covered

- That the distances are **right**: these rules also hold for a formula with the wrong Earth radius. The real value is checked in [unit/geo](../unit/geo.test.md) with Milan–Rome.
- Unordered tiers and the real rates, still to be defined.
