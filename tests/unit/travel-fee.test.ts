import { describe, expect, it } from 'vitest';
import { TRAVEL_FEE_TIERS, travelFee } from '@/lib/travel-fee';

const tiers = [
  { upToKm: 20, fee: 0 },
  { upToKm: 50, fee: 30 },
  { upToKm: 100, fee: 60 },
];

describe('travelFee', () => {
  it('calculates nothing without defined rates (work in progress)', () => {
    expect(TRAVEL_FEE_TIERS).toEqual([]);
    expect(travelFee(35)).toBeNull();
  });

  it('uses the first tier that includes the distance, limits included', () => {
    expect(travelFee(0, tiers)).toBe(0);
    expect(travelFee(20, tiers)).toBe(0);
    expect(travelFee(20.1, tiers)).toBe(30);
    expect(travelFee(100, tiers)).toBe(60);
  });

  it('returns null beyond the last tier or with invalid distances', () => {
    expect(travelFee(140, tiers)).toBeNull();
    expect(travelFee(-1, tiers)).toBeNull();
    expect(travelFee(Number.NaN, tiers)).toBeNull();
  });
});
