import { defaultLocale, isLocale, type Locale } from './config';

/** An entry of the `Accept-Language` header, already normalized. */
export interface LanguageRange {
  /** Full tag in lowercase (e.g. `en-us`, `*`). */
  tag: string;
  /** Primary subtag in lowercase (e.g. `en`). */
  primary: string;
  /** Quality factor, between 0 and 1. */
  q: number;
  /** Position of the entry in the header (after dropping empty entries). */
  index: number;
}

/**
 * `qvalue` according to RFC 9110 §12.4.2: `( "0" [ "." 0*3DIGIT ] ) / ( "1" [ "." 0*3("0") ] )`.
 */
const QVALUE = /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/;

/** Returns the entry's `q` value, `1` if missing, `null` if invalid. */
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
 * Parses an `Accept-Language` header. Entries that are empty, have no tag or have an invalid `q`
 * are dropped.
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
 * Chooses the supported language with the highest `q` (on a tie, the first in the header). The
 * wildcard `*` does not count as a supported language. Without candidates it returns
 * `defaultLocale`.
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
