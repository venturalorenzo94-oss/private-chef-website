import { test as base, expect } from '@playwright/test';

/**
 * `test` with the external calls intercepted, for fast and repeatable tests without network:
 * - Photon (city and address suggestions) answers with the places below;
 * - wa.me (quote submission) answers with an empty page: the test only reads the URL.
 */

interface FakePlace {
  name: string;
  state: string;
  country: string;
  /** [longitude, latitude], as in GeoJSON. */
  coordinates: [number, number];
}

/** Places known to the fake Photon, at different distances from the Chiasso base. */
export const PLACES = {
  /** ~5 km: no surcharge. */
  como: { name: 'Como', state: 'Lombardia', country: 'Italia', coordinates: [9.0852, 45.8081] },
  /** ~43 km: travel surcharge. */
  milano: { name: 'Milano', state: 'Lombardia', country: 'Italia', coordinates: [9.19, 45.4642] },
  /** ~518 km: outside the served area. */
  roma: { name: 'Roma', state: 'Lazio', country: 'Italia', coordinates: [12.4964, 41.9028] },
} satisfies Record<string, FakePlace>;

function photonResponse(query: string) {
  const q = query.toLowerCase();
  const features = Object.values(PLACES)
    .filter((place) => place.name.toLowerCase().startsWith(q.slice(0, 3)))
    .map((place, index) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: place.coordinates },
      properties: { osm_type: 'R', osm_id: index + 1, name: place.name, state: place.state, country: place.country },
    }));
  return { type: 'FeatureCollection', features };
}

export const test = base.extend({
  // The second argument is not called `use`: the React hooks rule would mistake it for a hook.
  context: async ({ context }, provide) => {
    await context.route('https://photon.komoot.io/**', (route) => {
      const query = new URL(route.request().url()).searchParams.get('q') ?? '';
      return route.fulfill({ json: photonResponse(query) });
    });
    await context.route('https://wa.me/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>WhatsApp</title>' }),
    );
    await provide(context);
  },
});

export { expect };
