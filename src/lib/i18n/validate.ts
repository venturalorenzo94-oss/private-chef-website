import { locales, type Locale } from './config';

export interface DictionaryValidationResult {
  ok: boolean;
  /** Keys present in another language but missing in this one. */
  missing: Partial<Record<Locale, string[]>>;
  /** Keys whose value is not a string, or is an empty/whitespace-only string. */
  empty: Partial<Record<Locale, string[]>>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Flattens a nested dictionary into a `dotted path → leaf value` map. Arrays use the index as a
 * segment (`cards.items.0.title`). Empty objects and arrays produce no keys.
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
 * Compares the dictionaries of all languages: for each one, reports the keys present in another
 * language but missing in it, and the keys with an empty or non-text value.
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
 * Throws an `Error` listing the missing or empty keys if the dictionaries are not valid. Example:
 * `Invalid dictionaries. Missing keys in en: hero.cta. Empty keys in it: footer.copyright.`
 */
export function assertValidDictionaries(dicts: Record<Locale, unknown>): void {
  const { ok, missing, empty } = validateDictionaries(dicts);
  if (ok) return;

  const parts: string[] = ['Invalid dictionaries.'];
  for (const locale of locales) {
    const keys = missing[locale];
    if (keys) parts.push(`Missing keys in ${locale}: ${keys.join(', ')}.`);
  }
  for (const locale of locales) {
    const keys = empty[locale];
    if (keys) parts.push(`Empty keys in ${locale}: ${keys.join(', ')}.`);
  }
  throw new Error(parts.join(' '));
}
