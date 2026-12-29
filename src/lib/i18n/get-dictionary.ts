import type { Locale } from './config';
import { en } from './dictionaries/en';
import { it, type Dictionary } from './dictionaries/it';
import { assertValidDictionaries } from './validate';

export type { Dictionary } from './dictionaries/it';

const dictionaries: Record<Locale, Dictionary> = { it, en };

// Module-level validation: pages are prerendered at build time, so missing or empty keys make the
// build fail with the list of keys (criterion 2.9).
assertValidDictionaries(dictionaries);

/** Returns the dictionary of the given language. */
export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
