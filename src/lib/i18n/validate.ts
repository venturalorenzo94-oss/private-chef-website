import { locales, type Locale } from './config';

export interface DictionaryValidationResult {
  ok: boolean;
  /** Chiavi presenti in un'altra lingua ma assenti in questa. */
  missing: Partial<Record<Locale, string[]>>;
  /** Chiavi con valore non stringa o stringa vuota/solo spazi. */
  empty: Partial<Record<Locale, string[]>>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Appiattisce un dizionario annidato in una mappa `percorso puntato → valore foglia`.
 * Gli array usano l'indice come segmento (`cards.items.0.title`).
 * Oggetti e array vuoti non producono chiavi.
 */
export function flattenKeys(dict: unknown, prefix = ''): Map<string, unknown> {
  const result = new Map<string, unknown>();

  const visit = (value: unknown, path: string): void => {
    let entries: [string, unknown][];
    if (Array.isArray(value)) {
      entries = value.map((item, index) => [String(index), item]);
    } else if (isRecord(value)) {
      entries = Object.entries(value);
    } else {
      result.set(path, value);
      return;
    }
    for (const [key, child] of entries) {
      visit(child, path === '' ? key : `${path}.${key}`);
    }
  };

  visit(dict, prefix);
  return result;
}

function isNonEmptyString(value: unknown): boolean {
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * Confronta i dizionari di tutte le lingue: per ciascuna riporta le chiavi presenti
 * in un'altra lingua ma assenti in essa e le chiavi con valore vuoto o non testuale.
 */
export function validateDictionaries(dicts: Record<Locale, unknown>): DictionaryValidationResult {
  const flat = new Map<Locale, Map<string, unknown>>(
    locales.map((locale) => [locale, flattenKeys(dicts[locale])]),
  );

  const missing: Partial<Record<Locale, string[]>> = {};
  const empty: Partial<Record<Locale, string[]>> = {};

  for (const locale of locales) {
    const own = flat.get(locale)!;

    const missingKeys = new Set<string>();
    for (const other of locales) {
      if (other === locale) continue;
      for (const key of flat.get(other)!.keys()) {
        if (!own.has(key)) missingKeys.add(key);
      }
    }
    if (missingKeys.size > 0) missing[locale] = [...missingKeys];

    const emptyKeys = [...own].filter(([, value]) => !isNonEmptyString(value)).map(([key]) => key);
    if (emptyKeys.length > 0) empty[locale] = emptyKeys;
  }

  const ok = Object.keys(missing).length === 0 && Object.keys(empty).length === 0;
  return { ok, missing, empty };
}

/**
 * Lancia un `Error` con l'elenco delle chiavi mancanti o vuote se i dizionari non sono validi.
 * Esempio: `Dizionari non validi. Chiavi mancanti in en: hero.cta. Chiavi vuote in it: footer.copyright.`
 */
export function assertValidDictionaries(dicts: Record<Locale, unknown>): void {
  const { ok, missing, empty } = validateDictionaries(dicts);
  if (ok) return;

  const parts: string[] = ['Dizionari non validi.'];
  for (const locale of locales) {
    const keys = missing[locale];
    if (keys) parts.push(`Chiavi mancanti in ${locale}: ${keys.join(', ')}.`);
  }
  for (const locale of locales) {
    const keys = empty[locale];
    if (keys) parts.push(`Chiavi vuote in ${locale}: ${keys.join(', ')}.`);
  }
  throw new Error(parts.join(' '));
}
