import { describe, expect, it } from 'vitest';
import { TRAVEL_FEE_TIERS, travelFee } from '@/lib/travel-fee';

const tiers = [
  { upToKm: 20, fee: 0 },
  { upToKm: 50, fee: 30 },
  { upToKm: 100, fee: 60 },
];

describe('travelFee', () => {
  it('senza tariffe definite non calcola nulla (in lavorazione)', () => {
    expect(TRAVEL_FEE_TIERS).toEqual([]);
    expect(travelFee(35)).toBeNull();
  });

  it('usa la prima fascia che comprende la distanza, limiti inclusi', () => {
    expect(travelFee(0, tiers)).toBe(0);
    expect(travelFee(20, tiers)).toBe(0);
    expect(travelFee(20.1, tiers)).toBe(30);
    expect(travelFee(100, tiers)).toBe(60);
  });

  it('oltre l’ultima fascia o con distanze non valide restituisce null', () => {
    expect(travelFee(140, tiers)).toBeNull();
    expect(travelFee(-1, tiers)).toBeNull();
    expect(travelFee(Number.NaN, tiers)).toBeNull();
  });
});
