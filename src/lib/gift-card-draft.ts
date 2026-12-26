import type { PlaceSuggestion } from './geo';

/**
 * Bozza del modulo gift card in `sessionStorage`: ricaricando la pagina i campi restano compilati
 * (anche la città scelta tra i suggerimenti). Sparisce chiudendo la scheda e dopo un ordine
 * andato a buon fine.
 */
export interface GiftCardDraft {
  /** Valori dei campi per `name`, come in `FormData`. */
  fields: Record<string, string>;
  /** Città scelta tra i suggerimenti (con le coordinate per la distanza). */
  city: PlaceSuggestion | null;
}

const KEY = 'gift-card-draft';

/** Campi da non salvare: tecnici o ricalcolati a ogni invio. */
const SKIP = new Set(['lang', 'website', 'elapsed', 'venue', 'venue-lat', 'venue-lng', 'venue-distanceKm']);

export function loadGiftCardDraft(): GiftCardDraft | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as Partial<GiftCardDraft>;
    return { fields: draft.fields ?? {}, city: draft.city ?? null };
  } catch {
    return null;
  }
}

export function saveGiftCardDraft(fields: Partial<Record<string, string>>, city: PlaceSuggestion | null): void {
  try {
    const kept = Object.fromEntries(Object.entries(fields).filter(([name]) => !SKIP.has(name)));
    window.sessionStorage.setItem(KEY, JSON.stringify({ fields: kept, city }));
  } catch {
    // Storage non disponibile (navigazione privata, quota): la bozza semplicemente non si salva.
  }
}

export function clearGiftCardDraft(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // niente da togliere
  }
}
