import { describe, expect, it } from 'vitest';
import { en } from '@/lib/i18n/dictionaries/en';
import { it as itDict } from '@/lib/i18n/dictionaries/it';
import {
  formatPrice,
  generateVoucherCode,
  giftCardAmount,
  packagePrice,
  GIFT_CARD_PACKAGE_PRICES,
  GIFT_CARD_PACKAGES,
  MESSAGE_MAX_LENGTH,
  orderFromMetadata,
  orderToMetadata,
  parseGiftCardOrder,
  voucherExpiry,
} from '@/lib/gift-cards';

const fields = {
  package: 'signature',
  people: '4',
  venue: 'Casa a Como',
  // Coordinate di Como (~5 km dalla sede di Chiasso).
  'venue-lat': '45.8081',
  'venue-lng': '9.0852',
  currency: 'eur',
  // Ignorato: l'importo è calcolato dal pacchetto e dalle persone.
  amount: '1',
  buyerName: '  Luca   Verdi ',
  buyerEmail: 'luca@esempio.it',
  recipientName: 'Giulia',
  message: 'Buon compleanno!',
  deliverTo: 'buyer',
  recipientEmail: '',
};

describe('parseGiftCardOrder', () => {
  it('normalizza un ordine valido', () => {
    const result = parseGiftCardOrder(fields, 'it');
    expect(result).toEqual({
      ok: true,
      order: {
        package: 'signature',
        people: 4,
        venue: 'Casa a Como',
        currency: 'eur',
        amount: 52000,
        buyerName: 'Luca Verdi',
        buyerEmail: 'luca@esempio.it',
        recipientName: 'Giulia',
        message: 'Buon compleanno!',
        deliverTo: 'buyer',
        recipientEmail: '',
        lang: 'it',
      },
    });
  });

  it('calcola l’importo: prezzo a persona del pacchetto × persone, anche in CHF', () => {
    const result = parseGiftCardOrder({ ...fields, package: 'prestige', people: '8', currency: 'chf' }, 'it');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.order.people).toBe(8);
      expect(result.order.currency).toBe('chf');
      expect(result.order.amount).toBe(GIFT_CARD_PACKAGE_PRICES.prestige.chf * 8 * 100);
    }
    expect(giftCardAmount('essential', 2, 'eur')).toBe(19000);
  });

  it('richiede un pacchetto valido e rifiuta importi oltre il massimo', () => {
    expect(parseGiftCardOrder({ ...fields, package: 'gold' }, 'it')).toEqual({ ok: false, invalid: ['package'] });
    // 44 × 230 = 10 120: oltre i 10 000 accettati, si segnala il numero di persone.
    expect(parseGiftCardOrder({ ...fields, package: 'prestige', people: '44' }, 'it')).toEqual({
      ok: false,
      invalid: ['people'],
    });
  });

  it('rifiuta campi mancanti o fuori dai limiti', () => {
    expect(
      parseGiftCardOrder(
        {
          ...fields,
          people: '1',
          venue: '',
          currency: 'usd',
          buyerName: '',
          buyerEmail: 'x',
        },
        'it',
      ),
    ).toEqual({
      ok: false,
      invalid: ['people', 'venue', 'currency', 'buyerName', 'buyerEmail'],
    });
  });

  it('accetta solo città scelte tra i suggerimenti ed entro 100 km dalla sede', () => {
    // Milano, ~43 km: servita (con supplemento di trasferta).
    expect(parseGiftCardOrder({ ...fields, 'venue-lat': '45.4642', 'venue-lng': '9.19' }, 'it').ok).toBe(true);
    // Roma, ~480 km: non servita.
    expect(parseGiftCardOrder({ ...fields, 'venue-lat': '41.9028', 'venue-lng': '12.4964' }, 'it')).toEqual({
      ok: false,
      invalid: ['venue'],
    });
    // Testo senza coordinate (nessuna città scelta dall'elenco).
    expect(parseGiftCardOrder({ ...fields, 'venue-lat': '', 'venue-lng': '' }, 'it')).toEqual({
      ok: false,
      invalid: ['venue'],
    });
  });

  it('richiede l’e-mail del destinatario solo se la gift card va a lui', () => {
    expect(parseGiftCardOrder({ ...fields, deliverTo: 'recipient' }, 'it')).toEqual({
      ok: false,
      invalid: ['recipientEmail'],
    });
    const ok = parseGiftCardOrder({ ...fields, recipientEmail: 'ignorata@esempio.it' }, 'it');
    expect(ok.ok && ok.order.recipientEmail).toBe('');
  });

  it('limita la lunghezza del messaggio', () => {
    const long = parseGiftCardOrder({ ...fields, message: 'x'.repeat(MESSAGE_MAX_LENGTH + 1) }, 'it');
    expect(long).toEqual({ ok: false, invalid: ['message'] });
  });
});

describe('metadati Stripe', () => {
  it('ordine → metadati → ordine', () => {
    const result = parseGiftCardOrder(
      { ...fields, deliverTo: 'recipient', recipientEmail: 'g@esempio.it' },
      'en',
    );
    if (!result.ok) throw new Error('ordine non valido');
    const metadata = orderToMetadata(result.order);
    expect(Object.values(metadata).every((v) => v.length <= 500)).toBe(true);
    expect(orderFromMetadata(metadata)).toEqual(result.order);
  });

  it('ignora sessioni che non sono gift card (persone o importo assenti)', () => {
    expect(orderFromMetadata({})).toBeNull();
    expect(orderFromMetadata(null)).toBeNull();
    expect(orderFromMetadata({ people: '2', venue: 'y', currency: 'chf', amount: '10' })).toBeNull();
  });

  it('emette comunque le gift card pagate prima che esistessero i pacchetti', () => {
    const result = parseGiftCardOrder(fields, 'it');
    if (!result.ok) throw new Error('ordine non valido');
    const legacy: Record<string, string> = { ...orderToMetadata(result.order) };
    delete legacy.package;
    expect(orderFromMetadata(legacy)).toEqual({ ...result.order, package: null });
  });
});

describe('codici e scadenza', () => {
  it('genera codici nel formato MR-XXXX-XXXX senza caratteri ambigui', () => {
    for (let i = 0; i < 200; i++) expect(generateVoucherCode()).toMatch(/^MR-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
  });

  it('scade dopo 12 mesi', () => {
    expect(voucherExpiry(new Date('2026-11-19T10:00:00Z')).toISOString()).toBe('2027-11-19T10:00:00.000Z');
  });
});

describe('prezzi', () => {
  it('formatta i prezzi nella lingua e nella valuta dell’ordine', () => {
    // Spazio non separabile (U+00A0) tra cifra e valuta, scritto esplicito: gli editor lo perdono.
    expect(formatPrice(17000, 'eur', 'it')).toBe('170\u00a0€');
    expect(formatPrice(17000, 'eur', 'en')).toBe('€170');
    // L'ordine \u00abCHF 170\u00bb / \u00ab170 CHF\u00bb dipende dalla versione dei dati ICU di Node.
    expect(formatPrice(17000, 'chf', 'it')).toMatch(/^(CHF\u00a0170|170\u00a0CHF)$/);
  });
});

describe('pacchetti', () => {
  it('ogni pacchetto ha un prezzo in euro e uno in franchi', () => {
    expect(packagePrice('signature', 'eur')).toBe(GIFT_CARD_PACKAGE_PRICES.signature.eur * 100);
    expect(packagePrice('signature', 'chf')).toBe(GIFT_CARD_PACKAGE_PRICES.signature.chf * 100);
    expect(giftCardAmount('prestige', 3, 'chf')).toBe(GIFT_CARD_PACKAGE_PRICES.prestige.chf * 300);
  });

  it('i prezzi a persona sono quelli dei menù della pagina Cena privata', () => {
    // Essential = 4 portate, Signature = 6 portate, Prestige = 6 portate con vini.
    GIFT_CARD_PACKAGES.forEach((pkg, index) => {
      for (const dict of [itDict, en]) {
        expect(dict.servicePage.menus.items[index].price).toBe(String(GIFT_CARD_PACKAGE_PRICES[pkg].eur));
        expect(dict.servicePage.menus.items[index].priceChf).toBe(String(GIFT_CARD_PACKAGE_PRICES[pkg].chf));
      }
    });
  });
});
