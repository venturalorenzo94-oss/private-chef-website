import { describe, expect, it } from 'vitest';
import { en } from '@/lib/i18n/dictionaries/en';
import { it as itDict } from '@/lib/i18n/dictionaries/it';
import { composeQuoteMessage, lowerFirst, type QuoteInfo } from '@/lib/quote-message';
import { whatsappUrl } from '@/lib/whatsapp';

const minimal: QuoteInfo = {
  firstName: 'Giulia',
  lastName: 'Bianchi',
  email: 'giulia@esempio.it',
  phone: '',
  eventType: { indices: [], other: '' },
  date: 'sabato 12 giugno 2027',
  dateEnd: '',
  guests: 80,
  budget: '',
  venue: null,
  address: '',
  distanceKm: null,
  formula: null,
  services: [],
  menu: [],
  allergies: '',
  notes: '',
  source: { indices: [], other: '' },
};

describe('composeQuoteMessage', () => {
  it('con i soli campi obbligatori produce un messaggio breve e completo', () => {
    expect(composeQuoteMessage(minimal, itDict.quote.message, 'it')).toBe(
      'Ciao Marco! Sono Giulia Bianchi e vorrei un preventivo per un evento sabato 12 giugno 2027, per circa 80 persone.\n\n' +
        'Puoi ricontattarmi a giulia@esempio.it. Grazie e a presto!',
    );
  });

  it('integra tutti i campi in frasi discorsive', () => {
    const message = composeQuoteMessage(
      {
        ...minimal,
        phone: '333 1234567',
        eventType: { indices: [2], other: '' },
        budget: '90 € a persona.',
        venue: 0,
        address: 'Villa Necchi, Milano',
        distanceKm: 47.2,
        services: ['catering', 'sommelier', 'DJ'],
        menu: [1, 2, 4],
        allergies: 'un ospite celiaco',
        notes: 'Vorremmo un aperitivo in giardino.',
        source: { indices: [0, 6], other: 'una fiera' },
      },
      itDict.quote.message,
      'it',
    );
    expect(message).toBe(
      [
        'Ciao Marco! Sono Giulia Bianchi e vorrei un preventivo per un matrimonio sabato 12 giugno 2027, per circa 80 persone. Come budget pensavo a 90 € a persona.',
        'L’evento sarà presso Villa Necchi, Milano (circa 47 km dalla sede, Chiasso).',
        'Mi servirebbero questi servizi: catering, sommelier e DJ. Per il menù mi piacerebbe una proposta di mare o vegetale, ma possiamo definirlo insieme. Da segnalare per allergie e intolleranze: un ospite celiaco.',
        'Aggiungo qualche dettaglio: Vorremmo un aperitivo in giardino.',
        'Ti ho conosciuto tramite Instagram e una fiera. Puoi ricontattarmi a giulia@esempio.it o al 333 1234567. Grazie e a presto!',
      ].join('\n\n'),
    );
  });

  it('cita la formula scelta con il prezzo a persona', () => {
    const formula = { name: 'Menù 6 portate', price: '120', currency: '€ / CHF' };
    const message = composeQuoteMessage(
      { ...minimal, eventType: { indices: [0], other: '' }, formula, services: ['sommelier'] },
      itDict.quote.message,
      'it',
    );
    expect(message).toContain('per una cena privata');
    expect(message).toContain(
      'Come formula mi interessa il menù 6 portate (120 € / CHF a persona). Mi servirebbero questi servizi: sommelier.',
    );
  });

  it('scrive l’intervallo di date per gli eventi di più giorni', () => {
    const message = composeQuoteMessage(
      { ...minimal, eventType: { indices: [2], other: '' }, dateEnd: 'lunedì 14 giugno 2027' },
      itDict.quote.message,
      'it',
    );
    expect(message).toContain('per un matrimonio dal sabato 12 giugno 2027 al lunedì 14 giugno 2027, per circa 80 persone.');
    const english = composeQuoteMessage(
      { ...minimal, date: 'Saturday 12 June 2027', dateEnd: 'Monday 14 June 2027' },
      en.quote.message,
      'en',
    );
    expect(english).toContain('from Saturday 12 June 2027 to Monday 14 June 2027, for about 80 guests.');
  });

  it('usa la frase della location quando non c’è un indirizzo', () => {
    const message = composeQuoteMessage({ ...minimal, venue: 1, guests: 1 }, en.quote.message, 'en');
    expect(message).toContain('for about 1 guest.');
    expect(message).toContain('I don’t have a venue yet');
  });

  it('«Da definire insieme» da solo', () => {
    expect(composeQuoteMessage({ ...minimal, menu: [4] }, itDict.quote.message, 'it')).toContain(
      'Il menù mi piacerebbe definirlo insieme.',
    );
  });
});

describe('frasi allineate alle opzioni del modulo', () => {
  it.each([
    ['it', itDict],
    ['en', en],
  ] as const)('%s', (_, dict) => {
    const { message, event, location, menu, source } = dict.quote;
    expect(message.eventTypes).toHaveLength(event.types.length);
    expect(message.venueOptions).toHaveLength(location.options.length);
    // Una frase per ogni opzione del menù (CMR-15: tolta «Da definire insieme», che non aveva frase).
    expect(message.menuOptions).toHaveLength(menu.options.length);
    expect(message.sources).toHaveLength(source.options.length);
  });
});

describe('lowerFirst', () => {
  it('abbassa solo le parole con iniziale maiuscola', () => {
    expect(lowerFirst('Personale per il servizio')).toBe('personale per il servizio');
    expect(lowerFirst('DJ')).toBe('DJ');
  });
});

describe('whatsappUrl', () => {
  it('tiene solo le cifre del numero e codifica il testo', () => {
    expect(whatsappUrl('+39 000 000 0000')).toBe('https://wa.me/390000000000');
    expect(whatsappUrl('+39 000 000 0000', 'Ciao & *grazie*\n')).toBe(
      'https://wa.me/390000000000?text=Ciao%20%26%20*grazie*%0A',
    );
  });
});
