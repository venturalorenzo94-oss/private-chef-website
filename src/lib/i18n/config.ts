/** Lingue supportate dal sito, nell'ordine di preferenza. */
export const locales = ['it', 'en'] as const;

export type Locale = (typeof locales)[number];

/** Lingua predefinita, usata come fallback nella negoziazione. */
export const defaultLocale: Locale = 'it';

/** Nome del sito: non tradotto (criterio 5.7). */
export const SITE_NAME = 'Marco Rossi Chef Privato';

/** Valori per `og:locale` per ciascuna lingua. */
export const ogLocales: Record<Locale, string> = { it: 'it_IT', en: 'en_US' };

/** Vero solo per i codici esatti delle lingue supportate (`it`, `en`). */
export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (locales as readonly string[]).includes(value);
}
