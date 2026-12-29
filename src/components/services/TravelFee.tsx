'use client';

import { useId, useState } from 'react';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import { CHEF_BASE, distanceKm, type PlaceSuggestion } from '@/lib/geo';
import { travelFee } from '@/lib/travel-fee';
import { VenueAutocomplete } from '../quote/VenueAutocomplete';
import styles from './TravelFee.module.css';

export interface TravelFeeProps {
  lang: Locale;
  content: Dictionary['servicePage']['travel'];
  /** Address field texts (suggestions, distance), the same as the Quote form. */
  location: Dictionary['quote']['location'];
  /** Accepted currencies, next to the amount. */
  currency: string;
}

/**
 * Travel surcharge calculator: address with suggestions, distance from the base (Via Motta 28,
 * Chiasso) and amount. The rates are a work in progress (`TRAVEL_FEE_TIERS`).
 */
export function TravelFee({ lang, content, location, currency }: Readonly<TravelFeeProps>) {
  const [place, setPlace] = useState<PlaceSuggestion | null>(null);
  const id = useId();
  const fee = place ? travelFee(distanceKm(CHEF_BASE, place.position)) : null;

  let result = content.empty;
  if (place && fee !== null) result = fee === 0 ? content.free : `${fee} ${currency}`;
  else if (place) result = content.pending;

  return (
    <section id="trasferta" className={styles.travel} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={styles.title}>
        {content.title}
      </h2>
      <p className={styles.text}>{content.text}</p>
      <div className={styles.calculator}>
        <div className="field">
          <label htmlFor={`${id}-address`}>{content.addressLabel}</label>
          <VenueAutocomplete
            id={`${id}-address`}
            name="travel-address"
            lang={lang}
            content={location}
            disabled={false}
            persist={false}
            allowTyped={false}
            showFarWarning={false}
            onPlaceChange={setPlace}
          />
        </div>
        <div className={styles.result} aria-live="polite">
          <span className={styles.resultLabel}>{content.feeLabel}</span>
          <span className={place && fee !== null ? styles.amount : styles.pending}>{result}</span>
        </div>
      </div>
    </section>
  );
}
