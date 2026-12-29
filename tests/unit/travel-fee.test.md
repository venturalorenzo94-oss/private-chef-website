# travel-fee.test.ts

**Test:** [travel-fee.test.ts](travel-fee.test.ts) · **Code under test:** [src/lib/travel-fee.ts](../../src/lib/travel-fee.ts) · **Cases:** 3 · **Mocks:** none

## What is checked

`travelFee(km, tiers)` returns the travel surcharge, or `null` when it cannot be calculated. The real rates have not been decided with Marco yet: `TRAVEL_FEE_TIERS` is empty. The tests therefore use **made-up tiers**, which are not the site's prices:

| Up to (inclusive) | Surcharge |
| --- | --- |
| 20 km | 0 |
| 50 km | 30 |
| 100 km | 60 |

## Cases

| Case | Input (km) | Tiers | Expected output |
| --- | --- | --- | --- |
| calculates nothing without defined rates | `35` | the site's real ones (empty list) | `null`; the test also checks that the list is empty |
| uses the first tier that includes the distance | `0` | test tiers | `0` |
| | `20` (exact limit) | test tiers | `0` |
| | `20.1` (just beyond) | test tiers | `30` |
| | `100` (last limit) | test tiers | `60` |
| beyond the last tier or invalid distances | `140` | test tiers | `null` |
| | `-1` | test tiers | `null` |
| | `NaN` | test tiers | `null` |

Mind the difference: `0` means "travel included", `null` means "to be agreed".

## What is not covered

- **The real rates.** When Marco defines them, the first case **will fail on purpose**: it must be replaced with the real values.
- The intermediate 50 km limit and `Infinity`.
- Tiers written in the wrong order: the function takes the first one that fits, so increasing order is a requirement that nothing checks.

The general rules (farther away never costs less) are in [property/geo](../property/geo.test.md).
