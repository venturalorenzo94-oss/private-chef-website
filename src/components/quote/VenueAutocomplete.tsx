'use client';

import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import {
  CHEF_BASE,
  FAR_DISTANCE_KM,
  distanceKm,
  formatDistanceKm,
  parsePhotonResponse,
  type PlaceSuggestion,
} from '@/lib/geo';
import { clearVenueDraft, loadVenueDraft, saveVenueDraft } from '@/lib/quote-draft';
import styles from './VenueAutocomplete.module.css';

type LocationContent = Dictionary['quote']['location'];

export interface VenueAutocompleteProps {
  id: string;
  name: string;
  lang: Locale;
  content: LocationContent;
  disabled: boolean;
  /** Required field left empty on submit. */
  invalid?: boolean;
  /** Saves and restores the Quote form draft (default). */
  persist?: boolean;
  /** First option "use the address as you wrote it" (default). */
  allowTyped?: boolean;
  /** Warning beyond 40 km from the base (default). */
  showFarWarning?: boolean;
  /** Searches only cities and towns, no addresses (e.g. the gift card dinner location). */
  citiesOnly?: boolean;
  /** Called with the place chosen from the suggestions, or `null` when there is none. */
  onPlaceChange?: (place: PlaceSuggestion | null) => void;
  /**
   * Place already chosen on opening (e.g. from the gift card draft); to change it, change `key`.
   */
  initialPlace?: PlaceSuggestion | null;
  /**
   * Beyond this distance, shows `tooFarMessage` (in red) instead of the surcharge warning: the area
   * is not served (e.g. gift cards beyond `MAX_SERVICE_KM`).
   */
  maxDistanceKm?: number;
  tooFarMessage?: string;
}

/** Field text for a chosen place. */
const placeLabel = (place: PlaceSuggestion) => [place.primary, place.secondary].filter(Boolean).join(', ');

/** Geocoding service (OpenStreetMap, free, no key). */
const PHOTON_URL = 'https://photon.komoot.io/api/';
const MIN_CHARS = 3;
const DEBOUNCE_MS = 300;
/**
 * Address field with suggestions while typing (ARIA combobox). When a place is chosen, it shows the
 * straight-line distance from the chef's base (Via Motta 28, Chiasso). When disabled, the field
 * keeps its text and choice, which become available again when re-enabled but are not submitted.
 */
export function VenueAutocomplete({
  id,
  name,
  lang,
  content,
  disabled,
  invalid = false,
  persist = true,
  allowTyped = true,
  showFarWarning = true,
  citiesOnly = false,
  onPlaceChange,
  initialPlace = null,
  maxDistanceKm,
  tooFarMessage,
}: Readonly<VenueAutocompleteProps>) {
  const [query, setQuery] = useState(initialPlace ? placeLabel(initialPlace) : '');
  // Results tagged with the query they answer: if it differs from the current one, the search is
  // still in progress.
  const [results, setResults] = useState<{ query: string; items: PlaceSuggestion[] }>({ query: '', items: [] });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [selected, setSelected] = useState<PlaceSuggestion | null>(initialPlace);
  const listId = useId();
  const statusId = useId();

  // After a language change, restores the draft (sessionStorage does not exist on the server),
  // otherwise deletes it. It is saved only in the handlers of user changes, so the double effect in
  // development (Strict Mode) does not overwrite the draft with the empty state.
  useEffect(() => {
    if (!persist) return;
    const draft = loadVenueDraft();
    if (draft) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off synchronization from sessionStorage
      setQuery(draft.query);
      setSelected(draft.selected);
    } else {
      clearVenueDraft();
    }
  }, [persist]);

  const save = (draft: { query: string; selected: PlaceSuggestion | null }) => {
    if (persist) saveVenueDraft(draft);
  };

  const text = query.trim();
  const searchable = !disabled && !selected && text.length >= MIN_CHARS;
  const suggestions = searchable && results.query === text ? results.items : [];
  const loading = searchable && results.query !== text;

  // Debounced search; ignored after a selection (the query matches the chosen label).
  useEffect(() => {
    if (!searchable) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      // Results near the base (Chiasso) first.
      const params = new URLSearchParams({
        q: text,
        limit: '6',
        lat: String(CHEF_BASE.lat),
        lon: String(CHEF_BASE.lng),
      });
      // Photon does not support Italian as an explicit language: the default uses local names.
      if (lang === 'en') params.set('lang', 'en');
      // Photon's "city" layer: cities, towns and villages, without streets or house numbers.
      if (citiesOnly) params.set('layer', 'city');
      try {
        const response = await fetch(`${PHOTON_URL}?${params}`, { signal: controller.signal });
        const parsed = response.ok ? parsePhotonResponse(await response.json()) : [];
        // Cities do not need the postcode: "Como, Lombardia, Italia" instead of "Como, 22100, …".
        const items = citiesOnly
          ? parsed.map((place) => ({ ...place, secondary: place.secondary.replace(/^[\dA-Z -]{3,10},\s*/, '') }))
          : parsed;
        setResults({ query: text, items });
        setActive(-1);
      } catch {
        if (!controller.signal.aborted) setResults({ query: text, items: [] });
      }
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchable, text, lang, citiesOnly]);

  const choose = (place: PlaceSuggestion) => {
    const label = placeLabel(place);
    setSelected(place);
    setQuery(label);
    setOpen(false);
    save({ query: label, selected: place });
    onPlaceChange?.(place);
  };

  const showList = open && searchable;
  const optionId = (index: number) => `${listId}-${index}`;
  // The first option is always the written text: whoever cannot find the address can keep their
  // own.
  const typedOffset = allowTyped ? 1 : 0;
  const optionCount = suggestions.length + typedOffset;
  const keepTyped = () => {
    setSelected(null);
    setOpen(false);
  };
  const chooseOption = (index: number) => {
    if (allowTyped && index === 0) keepTyped();
    else choose(suggestions[index - typedOffset]);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!showList || optionCount === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((i) => (i + 1) % optionCount);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => (i <= 0 ? optionCount - 1 : i - 1));
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      chooseOption(active);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  const km = selected ? distanceKm(CHEF_BASE, selected.position) : null;
  const distanceText = km !== null && !disabled ? content.distance.replace('{km}', formatDistanceKm(km, lang)) : '';

  return (
    <div className={styles.wrap}>
      <input
        id={id}
        name={name}
        value={query}
        disabled={disabled}
        required={!disabled}
        aria-invalid={invalid || undefined}
        placeholder={disabled ? content.addressDisabled : content.addressPlaceholder}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
        aria-describedby={statusId}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          setSelected(null);
          save({ query: event.target.value, selected: null });
          onPlaceChange?.(null);
        }}
        onKeyDown={onKeyDown}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      />
      {selected && km !== null && !disabled && (
        <>
          <input type="hidden" name={`${name}-lat`} value={selected.position.lat} />
          <input type="hidden" name={`${name}-lng`} value={selected.position.lng} />
          <input type="hidden" name={`${name}-distanceKm`} value={km.toFixed(1)} />
        </>
      )}

      <ul id={listId} role="listbox" aria-label={content.suggestionsLabel} className={styles.list} hidden={!showList}>
        {allowTyped && (
          <li
            id={optionId(0)}
            role="option"
            aria-selected={active === 0}
            className={`${styles.option} ${styles.typed}`}
            // mousedown before the input blur, so the choice is not lost.
            onMouseDown={(event) => {
              event.preventDefault();
              keepTyped();
            }}
            onMouseEnter={() => setActive(0)}
          >
            <span className={styles.primary}>{text}</span>
            <span className={styles.secondary}>{content.useTyped}</span>
          </li>
        )}
        {loading && suggestions.length === 0 && <li className={styles.note}>{content.searching}</li>}
        {!loading && suggestions.length === 0 && <li className={styles.note}>{content.noResults}</li>}
        {suggestions.map((place, index) => (
          <li
            key={place.id}
            id={optionId(index + typedOffset)}
            role="option"
            aria-selected={index + typedOffset === active}
            className={styles.option}
            onMouseDown={(event) => {
              event.preventDefault();
              choose(place);
            }}
            onMouseEnter={() => setActive(index + typedOffset)}
          >
            <span className={styles.primary}>{place.primary}</span>
            {place.secondary && <span className={styles.secondary}>{place.secondary}</span>}
          </li>
        ))}
        {suggestions.length > 0 && <li className={styles.credit}>© OpenStreetMap</li>}
      </ul>

      <p id={statusId} className={styles.distance} role="status">
        {distanceText}
        {distanceText && km !== null && maxDistanceKm !== undefined && km > maxDistanceKm ? (
          <span className={styles.warning}>{tooFarMessage}</span>
        ) : (
          showFarWarning &&
          distanceText &&
          km !== null &&
          km > FAR_DISTANCE_KM && <span className={styles.warning}>{content.farWarning}</span>
        )}
      </p>
    </div>
  );
}
