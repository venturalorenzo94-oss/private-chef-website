import { defaultLocale, isLocale, type Locale } from './config';

/** Una voce dell'intestazione `Accept-Language`, già normalizzata. */
export interface LanguageRange {
  /** Tag completo in minuscolo (es. `en-us`, `*`). */
  tag: string;
  /** Sottotag primario in minuscolo (es. `en`). */
  primary: string;
  /** Fattore di qualità, tra 0 e 1. */
  q: number;
  /** Posizione della voce nell'intestazione (dopo lo scarto delle voci vuote). */
  index: number;
}

/**
 * `qvalue` secondo RFC 9110 §12.4.2:
 * `( "0" [ "." 0*3DIGIT ] ) / ( "1" [ "." 0*3("0") ] )`.
 */
const QVALUE = /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/;

/** Restituisce il valore di `q` della voce, `1` se assente, `null` se non valido. */
function parseQ(params: string[]): number | null {
  for (const param of params) {
    const eq = param.indexOf('=');
    if (eq === -1) continue;
    const name = param.slice(0, eq).trim().toLowerCase();
    if (name !== 'q') continue;
    const value = param.slice(eq + 1).trim();
    return QVALUE.test(value) ? Number(value) : null;
  }
  return 1;
}

/**
 * Analizza un'intestazione `Accept-Language`.
 * Le voci vuote, senza tag o con un `q` non valido vengono scartate.
 */
export function parseAcceptLanguage(header: string | null | undefined): LanguageRange[] {
  if (!header) return [];

  const entries = header
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);

  const ranges: LanguageRange[] = [];
  entries.forEach((entry, index) => {
    const [rawTag, ...params] = entry.split(';');
    const tag = rawTag.trim().toLowerCase();
    if (tag.length === 0) return;

    const q = parseQ(params);
    if (q === null) return;

    const primary = tag.split('-')[0];
    ranges.push({ tag, primary, q, index });
  });
  return ranges;
}

/**
 * Sceglie la lingua supportata con `q` più alto (a parità, la prima
 * nell'intestazione). Il carattere jolly `*` non conta come lingua supportata.
 * Senza candidati restituisce `defaultLocale`.
 */
export function negotiateLocale(header: string | null | undefined): Locale {
  let best: (LanguageRange & { primary: Locale }) | null = null;

  for (const range of parseAcceptLanguage(header)) {
    if (range.q <= 0) continue;
    const { primary } = range;
    if (!isLocale(primary)) continue;
    if (
      best === null ||
      range.q > best.q ||
      (range.q === best.q && range.index < best.index)
    ) {
      best = { ...range, primary };
    }
  }

  return best?.primary ?? defaultLocale;
}
