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
  // Coordinates of Como (~5 km from the Chiasso base).
  'venue-lat': '45.8081',
  'venue-lng': '9.0852',
  currency: 'eur',
  // Ignored: the amount is calculated from the package and the people.
  amount: '1',
  buyerName: '  Luca   Verdi ',
  buyerEmail: 'luca@esempio.it',
  recipientName: 'Giulia',
  message: 'Buon compleanno!',
  deliverTo: 'buyer',
  recipientEmail: '',
};

describe('parseGiftCardOrder', () => {
  it('normalizes a valid order', () => {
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

  it('calculates the amount: package price per person × people, in CHF too', () => {
    const result = parseGiftCardOrder({ ...fields, package: 'prestige', people: '8', currency: 'chf' }, 'it');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.order.people).toBe(8);
      expect(result.order.currency).toBe('chf');
      expect(result.order.amount).toBe(GIFT_CARD_PACKAGE_PRICES.prestige.chf * 8 * 100);
    }
    expect(giftCardAmount('essential', 2, 'eur')).toBe(19000);
  });

  it('requires a valid package and rejects amounts above the maximum', () => {
    expect(parseGiftCardOrder({ ...fields, package: 'gold' }, 'it')).toEqual({ ok: false, invalid: ['package'] });
    // 44 × 230 = 10,120: beyond the accepted 10,000, the number of people is flagged.
    expect(parseGiftCardOrder({ ...fields, package: 'prestige', people: '44' }, 'it')).toEqual({
      ok: false,
      invalid: ['people'],
    });
  });

  it('rejects missing or out-of-range fields', () => {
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

  it('accepts only cities chosen from the suggestions and within 100 km of the base', () => {
    // Milan, ~43 km: served (with a travel surcharge).
    expect(parseGiftCardOrder({ ...fields, 'venue-lat': '45.4642', 'venue-lng': '9.19' }, 'it').ok).toBe(true);
    // Rome, ~518 km: not served.
    expect(parseGiftCardOrder({ ...fields, 'venue-lat': '41.9028', 'venue-lng': '12.4964' }, 'it')).toEqual({
      ok: false,
      invalid: ['venue'],
    });
    // Text without coordinates (no city chosen from the list).
    expect(parseGiftCardOrder({ ...fields, 'venue-lat': '', 'venue-lng': '' }, 'it')).toEqual({
      ok: false,
      invalid: ['venue'],
    });
  });

  it('requires the recipient email only if the gift card goes to them', () => {
    expect(parseGiftCardOrder({ ...fields, deliverTo: 'recipient' }, 'it')).toEqual({
      ok: false,
      invalid: ['recipientEmail'],
    });
    const ok = parseGiftCardOrder({ ...fields, recipientEmail: 'ignorata@esempio.it' }, 'it');
    expect(ok.ok && ok.order.recipientEmail).toBe('');
  });

  it('limits the message length', () => {
    const long = parseGiftCardOrder({ ...fields, message: 'x'.repeat(MESSAGE_MAX_LENGTH + 1) }, 'it');
    expect(long).toEqual({ ok: false, invalid: ['message'] });
  });
});

describe('Stripe metadata', () => {
  it('order → metadata → order', () => {
    const result = parseGiftCardOrder(
      { ...fields, deliverTo: 'recipient', recipientEmail: 'g@esempio.it' },
      'en',
    );
    if (!result.ok) throw new Error('invalid order');
    const metadata = orderToMetadata(result.order);
    expect(Object.values(metadata).every((v) => v.length <= 500)).toBe(true);
    expect(orderFromMetadata(metadata)).toEqual(result.order);
  });

  it('ignores sessions that are not gift cards (people or amount missing)', () => {
    expect(orderFromMetadata({})).toBeNull();
    expect(orderFromMetadata(null)).toBeNull();
    expect(orderFromMetadata({ people: '2', venue: 'y', currency: 'chf', amount: '10' })).toBeNull();
  });

  it('still issues gift cards paid before packages existed', () => {
    const result = parseGiftCardOrder(fields, 'it');
    if (!result.ok) throw new Error('invalid order');
    const legacy: Record<string, string> = { ...orderToMetadata(result.order) };
    delete legacy.package;
    expect(orderFromMetadata(legacy)).toEqual({ ...result.order, package: null });
  });
});

describe('codes and expiry', () => {
  it('generates codes in the MR-XXXX-XXXX format without ambiguous characters', () => {
    for (let i = 0; i < 200; i++) expect(generateVoucherCode()).toMatch(/^MR-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
  });

  it('expires after 12 months', () => {
    expect(voucherExpiry(new Date('2026-11-19T10:00:00Z')).toISOString()).toBe('2027-11-19T10:00:00.000Z');
  });
});

describe('prices', () => {
  it('formats prices in the language and currency of the order', () => {
    // Non-breaking space (U+00A0) between figure and currency, written explicitly: editors lose it.
    expect(formatPrice(17000, 'eur', 'it')).toBe('170\u00a0€');
    expect(formatPrice(17000, 'eur', 'en')).toBe('€170');
    // The order "CHF 170" / "170 CHF" depends on the version of Node's ICU data.
    expect(formatPrice(17000, 'chf', 'it')).toMatch(/^(CHF\u00a0170|170\u00a0CHF)$/);
  });
});

describe('packages', () => {
  it('every package has a price in euros and one in francs', () => {
    expect(packagePrice('signature', 'eur')).toBe(GIFT_CARD_PACKAGE_PRICES.signature.eur * 100);
    expect(packagePrice('signature', 'chf')).toBe(GIFT_CARD_PACKAGE_PRICES.signature.chf * 100);
    expect(giftCardAmount('prestige', 3, 'chf')).toBe(GIFT_CARD_PACKAGE_PRICES.prestige.chf * 300);
  });

  it('prices per person match the menus on the Private dinner page', () => {
    // Essential = 4 courses, Signature = 6 courses, Prestige = 6 courses with wines.
    GIFT_CARD_PACKAGES.forEach((pkg, index) => {
      for (const dict of [itDict, en]) {
        expect(dict.servicePage.menus.items[index].price).toBe(String(GIFT_CARD_PACKAGE_PRICES[pkg].eur));
        expect(dict.servicePage.menus.items[index].priceChf).toBe(String(GIFT_CARD_PACKAGE_PRICES[pkg].chf));
      }
    });
  });
});
