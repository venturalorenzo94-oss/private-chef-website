/** Fascia di distanza dalla sede (in linea d'aria) con il relativo supplemento di trasferta. */
export interface TravelFeeTier {
  /** Limite superiore della fascia, in km (incluso). */
  upToKm: number;
  /** Supplemento in euro / franchi per la serata. */
  fee: number;
}

/**
 * Fasce del supplemento di trasferta per la cena privata, in ordine di distanza crescente.
 * La trasferta entro 40 km dalla sede (Via Motta 28, Chiasso) è inclusa nei prezzi.
 *
 * In lavorazione: le tariffe oltre i 40 km sono da definire con Marco. Finché la lista è vuota
 * il calcolatore mostra solo la distanza e avvisa che l'importo arriverà con il preventivo.
 * Esempio di formato: `[{ upToKm: 40, fee: 0 }, { upToKm: 60, fee: 30 }, { upToKm: 100, fee: 60 }]`.
 */
export const TRAVEL_FEE_TIERS: readonly TravelFeeTier[] = [];

/**
 * Supplemento di trasferta per una distanza, oppure `null` se non è calcolabile: tariffe non
 * ancora definite o distanza oltre l'ultima fascia (costo da concordare).
 */
export function travelFee(km: number, tiers: readonly TravelFeeTier[] = TRAVEL_FEE_TIERS): number | null {
  if (!Number.isFinite(km) || km < 0) return null;
  const tier = tiers.find((t) => km <= t.upToKm);
  return tier ? tier.fee : null;
}
