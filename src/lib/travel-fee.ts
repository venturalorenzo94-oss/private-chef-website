/** Distance tier from the base (straight line) with its travel surcharge. */
export interface TravelFeeTier {
  /** Upper limit of the tier, in km (inclusive). */
  upToKm: number;
  /** Surcharge in euros / francs for the evening. */
  fee: number;
}

/**
 * Travel surcharge tiers for private dinners, in increasing order of distance. Travel within 40 km
 * of the base (Via Motta 28, Chiasso) is included in the prices.
 *
 * Work in progress: the rates beyond 40 km are to be defined with Marco. While the list is empty
 * the calculator only shows the distance and says that the amount will come with the quote. Example
 * format: `[{ upToKm: 40, fee: 0 }, { upToKm: 60, fee: 30 }, { upToKm: 100, fee: 60 }]`.
 */
export const TRAVEL_FEE_TIERS: readonly TravelFeeTier[] = [];

/**
 * Travel surcharge for a distance, or `null` if it cannot be calculated: rates not defined yet or
 * distance beyond the last tier (cost to be agreed).
 */
export function travelFee(km: number, tiers: readonly TravelFeeTier[] = TRAVEL_FEE_TIERS): number | null {
  if (!Number.isFinite(km) || km < 0) return null;
  const tier = tiers.find((t) => km <= t.upToKm);
  return tier ? tier.fee : null;
}
