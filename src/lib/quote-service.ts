import type { Locale } from './i18n/config';
import { isServicePage, pageFromSlug, pagePath, pageSlugs, type ServicePageKey } from './i18n/paths';

/** Quote URL parameter with the originating service, e.g. `?servizio=cena-privata`. */
export const SERVICE_PARAM = 'servizio';

/**
 * Event type in the form (position in `quote.event.types`) for each service. `null`: no matching
 * type, "Other" is chosen with the service name (catering: no preselection, it applies to weddings,
 * birthdays and other parties).
 */
export const SERVICE_EVENT_TYPE: Record<ServicePageKey, number | null> = {
  privateChef: 0,
  holidayChef: 1,
  catering: null,
  corporateEvents: 4,
  cookingClasses: null,
};

/** Link to the Quote page from a service page, with the type to preselect. */
export function quotePathForService(lang: Locale, service: ServicePageKey): string {
  return `${pagePath(lang, 'quote')}?${SERVICE_PARAM}=${encodeURIComponent(pageSlugs[service][lang])}`;
}

/** Service given in the URL parameter (slug in the page language), if valid. */
export function serviceFromParam(lang: Locale, value: string | null): ServicePageKey | undefined {
  if (!value) return undefined;
  const page = pageFromSlug(lang, value);
  return page && isServicePage(page) ? page : undefined;
}
