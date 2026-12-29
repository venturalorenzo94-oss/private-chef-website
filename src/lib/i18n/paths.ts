import { type Locale } from './config';

/**
 * Pages of the individual services, in the order of the Services list on the home page
 * (`services.items`).
 */
export const servicePages = ['privateChef', 'holidayChef', 'catering', 'corporateEvents', 'cookingClasses'] as const;

export type ServicePageKey = (typeof servicePages)[number];

/** Site pages. `home` is the language root, the others have a localized slug. */
export const pages = ['home', 'about', 'quote', 'giftCard', ...servicePages, 'privacy'] as const;

export type PageKey = (typeof pages)[number];

/** Pages with their own path segment after the language. */
export type SubPageKey = Exclude<PageKey, 'home'>;

/** Localized slugs of the subpages, e.g. `/it/preventivo` and `/en/quote`. */
export const pageSlugs: Record<SubPageKey, Record<Locale, string>> = {
  about: { it: 'chi-sono', en: 'about' },
  quote: { it: 'preventivo', en: 'quote' },
  giftCard: { it: 'gift-card', en: 'gift-card' },
  privateChef: { it: 'cena-privata', en: 'private-dinner' },
  holidayChef: { it: 'chef-vacanze', en: 'holiday-chef' },
  catering: { it: 'catering-matrimoni-compleanni', en: 'wedding-birthday-catering' },
  corporateEvents: { it: 'eventi-aziendali', en: 'corporate-events' },
  cookingClasses: { it: 'cooking-class', en: 'cooking-classes' },
  privacy: { it: 'privacy', en: 'privacy' },
};

export function isServicePage(page: PageKey): page is ServicePageKey {
  return (servicePages as readonly string[]).includes(page);
}

/** Localized root path of a language, e.g. `/it` or `/en`. */
export function localizedPath(locale: Locale): `/${Locale}` {
  return `/${locale}`;
}

/** Path of a page in the given language, e.g. `pagePath('it', 'quote')` → `/it/preventivo`. */
export function pagePath(locale: Locale, page: PageKey): string {
  if (page === 'home') return localizedPath(locale);
  return `${localizedPath(locale)}/${pageSlugs[page][locale]}`;
}

/** Subpage matching a slug in the given language, or `undefined` if it does not exist. */
export function pageFromSlug(locale: Locale, slug: string): SubPageKey | undefined {
  return (Object.keys(pageSlugs) as SubPageKey[]).find((page) => pageSlugs[page][locale] === slug);
}
