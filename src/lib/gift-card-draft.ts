import type { PlaceSuggestion } from './geo';

/**
 * Gift card form draft in `sessionStorage`: when the page is reloaded the fields stay filled in
 * (including the city chosen from the suggestions). It disappears when the tab is closed and after
 * a successful order.
 */
export interface GiftCardDraft {
  /** Field values by `name`, as in `FormData`. */
  fields: Record<string, string>;
  /** City chosen from the suggestions (with the coordinates for the distance). */
  city: PlaceSuggestion | null;
}

const KEY = 'gift-card-draft';

/** Fields not to save: technical ones or those recalculated on every submission. */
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
    // Storage unavailable (private browsing, quota): the draft is simply not saved.
  }
}

export function clearGiftCardDraft(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // nothing to remove
  }
}
