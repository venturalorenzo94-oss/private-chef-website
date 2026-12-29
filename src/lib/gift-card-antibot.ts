/**
 * Anti-bot trap of the gift card form: a hidden field that only bots fill in, and the time taken to
 * fill in the form, measured in the browser. No server dependencies: the form uses it too.
 */

/** Trap field: hidden from users, filled in by bots that complete everything. */
export const HONEYPOT_FIELD = 'website';
/** Milliseconds between opening the page and submitting, measured in the browser. */
export const ELAPSED_FIELD = 'elapsed';
/** Below this time nobody really fills in the form (package, people, names, email, city). */
export const MIN_FILL_MS = 3000;

/** True if the submission looks automated: trap field filled in or form submitted too quickly. */
export function isLikelyBot(formData: FormData): boolean {
  if (String(formData.get(HONEYPOT_FIELD) ?? '') !== '') return true;
  const elapsed = Number(formData.get(ELAPSED_FIELD));
  return !Number.isFinite(elapsed) || elapsed < MIN_FILL_MS;
}
