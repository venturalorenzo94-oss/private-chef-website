import { describe, expect, it } from 'vitest';
import { distanceKm, formatDistanceKm, parsePhotonResponse } from '@/lib/geo';

describe('distanceKm', () => {
  it('è zero per lo stesso punto', () => {
    expect(distanceKm({ lat: 45, lng: 9 }, { lat: 45, lng: 9 })).toBe(0);
  });

  it('Milano–Roma ≈ 477 km in linea d’aria', () => {
    const km = distanceKm({ lat: 45.4642, lng: 9.19 }, { lat: 41.9028, lng: 12.4964 });
    expect(km).toBeGreaterThan(470);
    expect(km).toBeLessThan(485);
  });

  it('è simmetrica', () => {
    const a = { lat: 40.85, lng: 14.27 };
    const b = { lat: 38.12, lng: 13.36 };
    expect(distanceKm(a, b)).toBeCloseTo(distanceKm(b, a), 9);
  });
});

describe('formatDistanceKm', () => {
  it('usa un decimale sotto i 10 km e nessuno oltre', () => {
    expect(formatDistanceKm(3.456, 'it')).toBe('3,5');
    expect(formatDistanceKm(123.6, 'en')).toBe('124');
  });
});

describe('parsePhotonResponse', () => {
  it('estrae etichette e coordinate e scarta duplicati e risultati senza coordinate', () => {
    const feature = {
      geometry: { coordinates: [9.19, 45.46] },
      properties: {
        osm_type: 'N',
        osm_id: 1,
        name: 'Villa Necchi',
        street: 'Via Mozart',
        housenumber: '14',
        postcode: '20122',
        city: 'Milano',
        state: 'Lombardia',
        country: 'Italia',
      },
    };
    const result = parsePhotonResponse({
      features: [feature, feature, { properties: { name: 'Senza coordinate' } }],
    });
    expect(result).toEqual([
      {
        id: 'N1',
        primary: 'Villa Necchi',
        secondary: 'Via Mozart 14, 20122 Milano, Lombardia, Italia',
        position: { lat: 45.46, lng: 9.19 },
      },
    ]);
  });

  it('usa via e civico quando manca il nome', () => {
    const [s] = parsePhotonResponse({
      features: [
        { geometry: { coordinates: [12.5, 41.9] }, properties: { street: 'Via Roma', housenumber: '1', city: 'Roma' } },
      ],
    });
    expect(s.primary).toBe('Via Roma 1');
    expect(s.secondary).toBe('Roma');
  });

  it('restituisce una lista vuota per risposte non valide', () => {
    expect(parsePhotonResponse(null)).toEqual([]);
    expect(parsePhotonResponse({})).toEqual([]);
  });
});
