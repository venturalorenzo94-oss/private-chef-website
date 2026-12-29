/** Languages supported by the site, in order of preference. */
export const locales = ['it', 'en'] as const;

export type Locale = (typeof locales)[number];

/** Default language, used as a fallback in the negotiation. */
export const defaultLocale: Locale = 'it';

/** Site name: not translated (criterion 5.7). */
export const SITE_NAME = 'Marco Rossi Chef Privato';

/** `og:locale` values for each language. */
export const ogLocales: Record<Locale, string> = { it: 'it_IT', en: 'en_US' };

/** True only for the exact codes of the supported languages (`it`, `en`). */
export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (locales as readonly string[]).includes(value);
}
