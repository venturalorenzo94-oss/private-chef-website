# geo.test.ts

**Test:** [geo.test.ts](geo.test.ts) · **Code under test:** [src/lib/geo.ts](../../src/lib/geo.ts) · **Cases:** 7 · **Mocks:** none

## What is checked

Three pure functions: the straight-line distance between two points, how it is written, and how responses from Photon (the service that suggests addresses) are read. Photon **is not called**: the test passes the function a ready-made, handwritten response. The distance decides the surcharge warning (beyond 40 km) and whether gift cards are blocked (beyond 100 km).

## Cases

### `distanceKm(a, b)`

| Case | Input | Expected output |
| --- | --- | --- |
| is zero for the same point | (45, 9) and (45, 9) | exactly `0` |
| Milan–Rome ≈ 477 km | Milan (45.4642, 9.19) and Rome (41.9028, 12.4964) | between 470 and 485 km, limits excluded (the actual value is 476.9) |
| is symmetric | a = (40.85, 14.27), b = (38.12, 13.36) | `distanceKm(a, b)` equals `distanceKm(b, a)` to the 9th decimal |

### `formatDistanceKm(km, language)`

| Case | Input | Expected output |
| --- | --- | --- |
| one decimal below 10 km | `3.456`, `'it'` | `'3,5'` (rounded, with a comma) |
| no decimals above | `123.6`, `'en'` | `'124'` |

Both inputs are in the same case: "uses one decimal below 10 km and none above".

### `parsePhotonResponse(json)`

**Extracts labels and coordinates and drops duplicates and results without coordinates**

- **Input:** three results. The first two are identical: `osm_type: 'N'`, `osm_id: 1`, Villa Necchi, Via Mozart 14, 20122 Milano, Lombardia, Italia, coordinates `[9.19, 45.46]`. The third only has the name "Senza coordinate" (without coordinates).
- **Expected output:** a single suggestion, exactly this one:

| Field | Value |
| --- | --- |
| `id` | `'N1'` |
| `primary` | `'Villa Necchi'` |
| `secondary` | `'Via Mozart 14, 20122 Milano, Lombardia, Italia'` |
| `position` | `{ lat: 45.46, lng: 9.19 }` (Photon writes longitude first: the test checks that they are swapped) |

| Case | Input | Expected output |
| --- | --- | --- |
| uses street and house number when the name is missing | a result with street "Via Roma", number "1", city "Roma", no name | `primary: 'Via Roma 1'`, `secondary: 'Roma'` |
| empty list for invalid responses | `null`, then `{}` | `[]` in both cases |

## What is not covered

- **The limits of the served area** (`INCLUDED_TRAVEL_KM` = 40, `MAX_SERVICE_KM` = 100): they do not appear here. See [gift-cards](gift-cards.test.md), where the 100 km limit is only checked roughly.
- **The 10 km boundary:** 9.96 is written `'10,0'` and 10 is written `'10'`. No test pins down this behavior.
- **Results with only the city**, non-numeric coordinates, and the fallback `id` when `osm_type` and `osm_id` are missing.
- **The network call to Photon** (errors, timeouts, waiting between keystrokes): it is in the component, and the end-to-end tests use a simulated Photon that always answers.

The general rules on `distanceKm`, with random points, are in [property/geo](../property/geo.test.md).
