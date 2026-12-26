/** Punto geografico in gradi decimali. */
export interface LatLng {
  lat: number;
  lng: number;
}

/** Suggerimento di indirizzo mostrato durante la digitazione. */
export interface PlaceSuggestion {
  id: string;
  /** Riga principale (nome del luogo o via e civico). */
  primary: string;
  /** Riga secondaria (CAP, città, provincia, paese). */
  secondary: string;
  position: LatLng;
}

/** Base dello chef: Via Motta 28, Chiasso (Svizzera). Le distanze si misurano da qui. */
export const CHEF_BASE: LatLng = { lat: 45.8389, lng: 9.0323 };

/** Indirizzo della base, mostrato nei testi del sito. */
export const CHEF_BASE_ADDRESS = 'Via Motta 28, 6830 Chiasso, Svizzera';

/** Trasferta inclusa fino a questa distanza dalla base (km); oltre, supplemento. */
export const INCLUDED_TRAVEL_KM = 40;

/** Oltre questa distanza dalla base può essere previsto un costo di trasferta. */
export const FAR_DISTANCE_KM = INCLUDED_TRAVEL_KM;

/** Oltre questa distanza dalla sede la zona non è ancora servita: niente gift card. */
export const MAX_SERVICE_KM = 100;

const EARTH_RADIUS_KM = 6371;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Distanza in linea d'aria (formula dell'emisenoverso) in km. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Formatta una distanza: una cifra decimale sotto i 10 km, intera oltre. */
export function formatDistanceKm(km: number, locale: string): string {
  const digits = km < 10 ? 1 : 0;
  return new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(km);
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: Record<string, string | number | undefined>;
}

/**
 * Converte la risposta GeoJSON di Photon (https://photon.komoot.io) in suggerimenti,
 * scartando i risultati senza coordinate e i duplicati con la stessa etichetta.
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
