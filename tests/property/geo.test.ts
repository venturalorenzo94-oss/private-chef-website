import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { distanceKm, type LatLng } from '@/lib/geo';
import { travelFee, type TravelFeeTier } from '@/lib/travel-fee';
import { whatsappUrl } from '@/lib/whatsapp';

// Property-based tests (fast-check): see tests/property/gift-cards.test.ts.

const point: fc.Arbitrary<LatLng> = fc.record({
  lat: fc.double({ min: -90, max: 90, noNaN: true }),
  lng: fc.double({ min: -180, max: 180, noNaN: true }),
});

/** Half the Earth's circumference: no point is farther away than this. */
const HALF_EARTH_KM = Math.PI * 6371;

/**
 * One meter of tolerance: with nearly antipodal points, decimal rounding shifts the result by a few
 * centimeters even though the formula is not wrong.
 */
const ROUNDING_KM = 1e-3;

describe('distanceKm (properties)', () => {
  it('is zero from a point to itself and does not depend on direction', () => {
    fc.assert(
      fc.property(point, point, (a, b) => {
        expect(distanceKm(a, a)).toBeCloseTo(0, 6);
        expect(distanceKm(a, b)).toBeCloseTo(distanceKm(b, a), 6);
      }),
    );
  });

  it('is between 0 and half the Earth circumference', () => {
    fc.assert(
      fc.property(point, point, (a, b) => {
        const d = distanceKm(a, b);
        expect(d).toBeGreaterThanOrEqual(0);
        expect(d).toBeLessThanOrEqual(HALF_EARTH_KM + 1e-6);
      }),
    );
  });

  it('respects the triangle inequality: going through a third point is never shorter', () => {
    fc.assert(
      fc.property(point, point, point, (a, b, c) => {
        expect(distanceKm(a, c)).toBeLessThanOrEqual(distanceKm(a, b) + distanceKm(b, c) + ROUNDING_KM);
      }),
    );
  });
});

/** Tiers increasing in distance and surcharge, like the ones Marco will define. */
const tiers: fc.Arbitrary<TravelFeeTier[]> = fc
  .uniqueArray(fc.integer({ min: 1, max: 300 }), { minLength: 1, maxLength: 6 })
  .chain((limits) =>
    fc.array(fc.integer({ min: 0, max: 200 }), { minLength: limits.length, maxLength: limits.length }).map((fees) => {
      const sortedLimits = [...limits].sort((x, y) => x - y);
      const sortedFees = [...fees].sort((x, y) => x - y);
      return sortedLimits.map((upToKm, i) => ({ upToKm, fee: sortedFees[i] }));
    }),
  );

describe('travelFee (properties)', () => {
  it('farther away never costs less', () => {
    fc.assert(
      fc.property(tiers, fc.double({ min: 0, max: 300, noNaN: true }), fc.double({ min: 0, max: 300, noNaN: true }), (t, x, y) => {
        const [near, far] = x <= y ? [x, y] : [y, x];
        const feeNear = travelFee(near, t);
        const feeFar = travelFee(far, t);
        if (feeNear !== null && feeFar !== null) expect(feeFar).toBeGreaterThanOrEqual(feeNear);
        // Beyond the last tier the cost is to be agreed: it stays so farther away too.
        if (feeNear === null) expect(feeFar).toBeNull();
      }),
    );
  });

  it("gives an amount exactly up to the limit of the last tier", () => {
    fc.assert(
      fc.property(tiers, fc.double({ min: 0, max: 400, noNaN: true }), (t, km) => {
        const last = t[t.length - 1].upToKm;
        expect(travelFee(km, t) === null).toBe(km > last);
      }),
    );
  });
});

describe('whatsappUrl (properties)', () => {
  it('the message arrives unchanged, whatever characters it contains', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, unit: 'grapheme' }), (text) => {
        const url = new URL(whatsappUrl('+41 79 000 00 00', text));
        expect(url.pathname).toBe('/41790000000');
        expect(url.searchParams.get('text')).toBe(text);
      }),
    );
  });
});
