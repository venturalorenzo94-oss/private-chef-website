/** Geographic point in decimal degrees. */
export interface LatLng {
  lat: number;
  lng: number;
}

/** Address suggestion shown while typing. */
export interface PlaceSuggestion {
  id: string;
  /** Main line (place name, or street and house number). */
  primary: string;
  /** Secondary line (postcode, city, province, country). */
  secondary: string;
  position: LatLng;
}

/** The chef's base: Via Motta 28, Chiasso (Switzerland). Distances are measured from here. */
export const CHEF_BASE: LatLng = { lat: 45.8389, lng: 9.0323 };

/** Address of the base, shown in the site texts. */
export const CHEF_BASE_ADDRESS = 'Via Motta 28, 6830 Chiasso, Svizzera';

/** Travel included up to this distance from the base (km); beyond it, a surcharge. */
export const INCLUDED_TRAVEL_KM = 40;

/** Beyond this distance from the base there may be a travel cost. */
export const FAR_DISTANCE_KM = INCLUDED_TRAVEL_KM;

/** Beyond this distance from the base the area is not served yet: no gift cards. */
export const MAX_SERVICE_KM = 100;

const EARTH_RADIUS_KM = 6371;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Straight-line distance (haversine formula) in km. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Formats a distance: one decimal below 10 km, whole number above. */
export function formatDistanceKm(km: number, locale: string): string {
  const digits = km < 10 ? 1 : 0;
  return new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(km);
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: Record<string, string | number | undefined>;
}

/**
 * Converts Photon's GeoJSON response (https://photon.komoot.io) into suggestions, dropping results
 * without coordinates and duplicates with the same label.
 */
export function parsePhotonResponse(json: unknown): PlaceSuggestion[] {
  const features = (json as { features?: PhotonFeature[] } | null)?.features;
  if (!Array.isArray(features)) return [];

  const seen = new Set<string>();
  const result: PlaceSuggestion[] = [];
  for (const feature of features) {
    const coords = feature.geometry?.coordinates;
    const p = feature.properties ?? {};
    if (!coords || typeof coords[0] !== 'number' || typeof coords[1] !== 'number') continue;

    const str = (key: string) => (p[key] === undefined ? '' : String(p[key]).trim());
    const street = [str('street'), str('housenumber')].filter(Boolean).join(' ');
    const primary = str('name') || street || str('city');
    if (!primary) continue;

    const place = [str('postcode'), str('city') !== primary ? str('city') : ''].filter(Boolean).join(' ');
    const secondary = [street !== primary ? street : '', place, str('state'), str('country')]
      .filter(Boolean)
      .join(', ');

    const key = `${primary}|${secondary}`;
    if (seen.has(key)) continue;
    seen.add(key);

    result.push({
      id: `${str('osm_type')}${str('osm_id')}` || key,
      primary,
      secondary,
      position: { lat: coords[1], lng: coords[0] },
    });
  }
  return result;
}
