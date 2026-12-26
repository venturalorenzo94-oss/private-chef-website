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
  /** Campo obbligatorio lasciato vuoto all'invio. */
  invalid?: boolean;
  /** Salva e ripristina la bozza del modulo Preventivo (predefinito). */
  persist?: boolean;
  /** Prima opzione «usa l'indirizzo come l'hai scritto» (predefinito). */
  allowTyped?: boolean;
  /** Avviso oltre i 40 km dalla sede (predefinito). */
  showFarWarning?: boolean;
  /** Cerca solo città e paesi, niente indirizzi (es. il luogo della cena della gift card). */
  citiesOnly?: boolean;
  /** Chiamata con il luogo scelto tra i suggerimenti, o `null` quando non ce n'è uno. */
  onPlaceChange?: (place: PlaceSuggestion | null) => void;
  /** Luogo già scelto all'apertura (es. dalla bozza della gift card); per cambiarlo, cambiare `key`. */
  initialPlace?: PlaceSuggestion | null;
  /**
   * Oltre questa distanza mostra `tooFarMessage` (in rosso) al posto dell'avviso di supplemento:
   * la zona non è servita (es. gift card oltre `MAX_SERVICE_KM`).
   */
  maxDistanceKm?: number;
  tooFarMessage?: string;
}

/** Testo del campo per un luogo scelto. */
const placeLabel = (place: PlaceSuggestion) => [place.primary, place.secondary].filter(Boolean).join(', ');

/** Servizio di geocodifica (OpenStreetMap, gratuito, senza chiave). */
const PHOTON_URL = 'https://photon.komoot.io/api/';
const MIN_CHARS = 3;
const DEBOUNCE_MS = 300;
/**
 * Campo indirizzo con suggerimenti durante la digitazione (combobox ARIA). Alla scelta di un
 * luogo mostra la distanza in linea d'aria dalla base dello chef (Via Motta 28, Chiasso). Da disattivato il
 * campo conserva testo e scelta, che tornano disponibili alla riattivazione ma non vengono inviati.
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
  // Risultati etichettati con la query a cui rispondono: se non coincide con quella attuale
  // la ricerca è ancora in corso.
  const [results, setResults] = useState<{ query: string; items: PlaceSuggestion[] }>({ query: '', items: [] });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [selected, setSelected] = useState<PlaceSuggestion | null>(initialPlace);
  const listId = useId();
  const statusId = useId();

  // Dopo un cambio di lingua ripristina la bozza (sessionStorage non esiste lato server),
  // altrimenti la cancella. Si salva solo nei gestori delle modifiche dell'utente, così il
  // doppio effetto di sviluppo (Strict Mode) non sovrascrive la bozza con lo stato vuoto.
  useEffect(() => {
    if (!persist) return;
    const draft = loadVenueDraft();
    if (draft) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sincronizzazione una tantum da sessionStorage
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

  // Ricerca con debounce; ignorata dopo una selezione (la query coincide con l'etichetta scelta).
  useEffect(() => {
    if (!searchable) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      // Risultati vicini alla sede (Chiasso) per primi.
      const params = new URLSearchParams({
        q: text,
        limit: '6',
        lat: String(CHEF_BASE.lat),
        lon: String(CHEF_BASE.lng),
      });
      // Photon non supporta l'italiano come lingua esplicita: il default usa i nomi locali.
      if (lang === 'en') params.set('lang', 'en');
      // Livello «city» di Photon: città, paesi e frazioni, senza vie né numeri civici.
      if (citiesOnly) params.set('layer', 'city');
      try {
        const response = await fetch(`${PHOTON_URL}?${params}`, { signal: controller.signal });
        const parsed = response.ok ? parsePhotonResponse(await response.json()) : [];
        // Per le città il CAP non serve: «Como, Lombardia, Italia» invece di «Como, 22100, …».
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
  // La prima opzione è sempre il testo scritto: chi non trova l'indirizzo può tenere il proprio.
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
            // mousedown prima del blur dell'input, così la scelta non si perde.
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
