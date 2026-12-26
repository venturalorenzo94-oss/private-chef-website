import type { Locale } from './config';
import { en } from './dictionaries/en';
import { it, type Dictionary } from './dictionaries/it';
import { assertValidDictionaries } from './validate';

export type { Dictionary } from './dictionaries/it';

const dictionaries: Record<Locale, Dictionary> = { it, en };

// Validazione a livello di modulo: le pagine sono prerenderizzate in Build, quindi
// chiavi mancanti o vuote fanno fallire la Build con l'elenco delle chiavi (criterio 2.9).
assertValidDictionaries(dictionaries);

/** Restituisce il dizionario della lingua indicata. */
export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
