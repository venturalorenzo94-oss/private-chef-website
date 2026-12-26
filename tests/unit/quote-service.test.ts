import { describe, expect, it } from 'vitest';
import { en } from '@/lib/i18n/dictionaries/en';
import { it as itDict } from '@/lib/i18n/dictionaries/it';
import { servicePages } from '@/lib/i18n/paths';
import { quotePathForService, SERVICE_EVENT_TYPE, serviceFromParam } from '@/lib/quote-service';

describe('quotePathForService / serviceFromParam', () => {
  it('crea il link al Preventivo con lo slug del servizio nella lingua della pagina', () => {
    expect(quotePathForService('it', 'privateChef')).toBe('/it/preventivo?servizio=cena-privata');
    expect(quotePathForService('en', 'cookingClasses')).toBe('/en/quote?servizio=cooking-classes');
  });

  it('riconosce solo servizi validi nella lingua della pagina', () => {
    for (const service of servicePages) {
      const slug = new URL(quotePathForService('it', service), 'http://x').searchParams.get('servizio');
      expect(serviceFromParam('it', slug)).toBe(service);
    }
    expect(serviceFromParam('it', 'preventivo')).toBeUndefined();
    expect(serviceFromParam('it', 'private-dinner')).toBeUndefined();
    expect(serviceFromParam('it', null)).toBeUndefined();
  });

  it('ogni tipologia indicata esiste nel modulo, in entrambe le lingue', () => {
    expect(itDict.quote.event.types[SERVICE_EVENT_TYPE.privateChef!]).toBe('Cena privata');
    expect(itDict.quote.event.types[SERVICE_EVENT_TYPE.holidayChef!]).toBe('Chef privato per la tua vacanza');
    expect(SERVICE_EVENT_TYPE.catering).toBeNull();
    expect(itDict.quote.event.types[SERVICE_EVENT_TYPE.corporateEvents!]).toBe('Evento aziendale');
    for (const index of Object.values(SERVICE_EVENT_TYPE)) {
      if (index !== null) expect(en.quote.event.types[index]).toBeTruthy();
    }
  });
});
