import type { Locale } from './i18n/config';
import { isServicePage, pageFromSlug, pagePath, pageSlugs, type ServicePageKey } from './i18n/paths';

/** Parametro dell'URL del Preventivo con il servizio di provenienza, es. `?servizio=cena-privata`. */
export const SERVICE_PARAM = 'servizio';

/**
 * Tipologia di evento del modulo (posizione in `quote.event.types`) per ogni servizio.
 * `null`: nessuna tipologia corrispondente, si sceglie «Altro» con il nome del servizio
 * (catering: nessuna preselezione, vale per matrimoni, compleanni e altre feste).
 */
export const SERVICE_EVENT_TYPE: Record<ServicePageKey, number | null> = {
  privateChef: 0,
  holidayChef: 1,
  catering: null,
  corporateEvents: 4,
  cookingClasses: null,
};

/** Link al Preventivo dalla pagina di un servizio, con la tipologia da preselezionare. */
export function quotePathForService(lang: Locale, service: ServicePageKey): string {
  return `${pagePath(lang, 'quote')}?${SERVICE_PARAM}=${encodeURIComponent(pageSlugs[service][lang])}`;
}

/** Servizio indicato nel parametro dell'URL (slug nella lingua della pagina), se valido. */
export function serviceFromParam(lang: Locale, value: string | null): ServicePageKey | undefined {
  if (!value) return undefined;
  const page = pageFromSlug(lang, value);
  return page && isServicePage(page) ? page : undefined;
}
