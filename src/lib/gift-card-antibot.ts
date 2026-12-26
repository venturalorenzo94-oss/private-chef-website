/**
 * Trappola anti-bot del modulo gift card: un campo nascosto che solo i bot compilano e il tempo
 * di compilazione misurato nel browser. Senza dipendenze dal server: lo usa anche il modulo.
 */

/** Campo trappola: nascosto agli utenti, i bot che compilano tutto lo riempiono. */
export const HONEYPOT_FIELD = 'website';
/** Millisecondi trascorsi tra l'apertura della pagina e l'invio, misurati nel browser. */
export const ELAPSED_FIELD = 'elapsed';
/** Sotto questo tempo nessuno compila davvero il modulo (pacchetto, persone, nomi, e-mail, città). */
export const MIN_FILL_MS = 3000;

/** Vero se l'invio sembra automatico: campo trappola compilato o modulo inviato troppo in fretta. */
export function isLikelyBot(formData: FormData): boolean {
  if (String(formData.get(HONEYPOT_FIELD) ?? '') !== '') return true;
  const elapsed = Number(formData.get(ELAPSED_FIELD));
  return !Number.isFinite(elapsed) || elapsed < MIN_FILL_MS;
}
