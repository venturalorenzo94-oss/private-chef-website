import { type Locale } from './config';

/** Pagine dei singoli servizi, nell'ordine della lista Servizi in Home (`services.items`). */
export const servicePages = ['privateChef', 'holidayChef', 'catering', 'corporateEvents', 'cookingClasses'] as const;

export type ServicePageKey = (typeof servicePages)[number];

/** Pagine del sito. `home` è la radice della lingua, le altre hanno uno slug localizzato. */
export const pages = ['home', 'about', 'quote', 'giftCard', ...servicePages, 'privacy'] as const;

export type PageKey = (typeof pages)[number];

/** Pagine con un proprio segmento di percorso dopo la lingua. */
export type SubPageKey = Exclude<PageKey, 'home'>;

/** Slug localizzati delle sottopagine, es. `/it/preventivo` e `/en/quote`. */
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

/** Percorso radice localizzato di una lingua, es. `/it` o `/en`. */
export function localizedPath(locale: Locale): `/${Locale}` {
  return `/${locale}`;
}

/** Percorso di una pagina nella lingua indicata, es. `pagePath('it', 'quote')` → `/it/preventivo`. */
export function pagePath(locale: Locale, page: PageKey): string {
  if (page === 'home') return localizedPath(locale);
  return `${localizedPath(locale)}/${pageSlugs[page][locale]}`;
}

/** Sottopagina corrispondente a uno slug nella lingua indicata, o `undefined` se non esiste. */
export function pageFromSlug(locale: Locale, slug: string): SubPageKey | undefined {
  return (Object.keys(pageSlugs) as SubPageKey[]).find((page) => pageSlugs[page][locale] === slug);
}
