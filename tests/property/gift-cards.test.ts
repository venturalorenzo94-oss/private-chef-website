import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CHEF_BASE } from '@/lib/geo';
import {
  GIFT_CARD_CURRENCIES,
  GIFT_CARD_MAX_AMOUNT,
  GIFT_CARD_MIN_AMOUNT,
  GIFT_CARD_PACKAGES,
  generateVoucherCode,
  giftCardAmount,
  orderFromMetadata,
  orderToMetadata,
  parseGiftCardOrder,
} from '@/lib/gift-cards';
import { printableText } from '@/lib/gift-card-voucher';

/**
 * Property-based tests (fast-check): instead of a few handwritten examples, each property is
 * checked on a hundred randomly generated inputs. If one fails, fast-check shrinks the input to the
 * smallest case that breaks it and prints it, together with the seed to reproduce it.
 */

/** Text that is not empty after collapsing spaces. */
const text = (maxLength: number) =>
  fc.string({ minLength: 1, maxLength }).filter((value) => value.replaceAll(/\s+/g, ' ').trim() !== '');

/** Fields of a plausible gift card form: a city within ~50 km of Chiasso, so served. */
const orderFields = fc.record({
  package: fc.constantFrom(...GIFT_CARD_PACKAGES),
  people: fc.integer({ min: 2, max: 40 }).map(String),
  venue: text(120),
  'venue-lat': fc.double({ min: CHEF_BASE.lat - 0.4, max: CHEF_BASE.lat + 0.4, noNaN: true }).map(String),
  'venue-lng': fc.double({ min: CHEF_BASE.lng - 0.4, max: CHEF_BASE.lng + 0.4, noNaN: true }).map(String),
  currency: fc.constantFrom(...GIFT_CARD_CURRENCIES, 'EUR', 'CHF'),
  buyerName: text(100),
  buyerEmail: fc.emailAddress(),
  recipientName: text(100),
  message: fc.string({ maxLength: 200 }),
  deliverTo: fc.constantFrom('buyer', 'recipient'),
  recipientEmail: fc.emailAddress(),
  // Field that a tampered browser could add: it must be ignored.
  amount: fc.integer().map(String),
});

const lang = fc.constantFrom('it' as const, 'en' as const);

describe('parseGiftCardOrder (properties)', () => {
  it('never throws, whatever comes from the browser', () => {
    fc.assert(
      fc.property(fc.dictionary(fc.string(), fc.string()), lang, (fields, l) => {
        const result = parseGiftCardOrder(fields, l);
        expect(typeof result.ok).toBe('boolean');
      }),
    );
  });

  it("the amount is always price × people, within the limits, and never the one sent by the browser", () => {
    fc.assert(
      fc.property(orderFields, lang, (fields, l) => {
        const result = parseGiftCardOrder(fields, l);
        fc.pre(result.ok);
        if (!result.ok) return;
        const { order } = result;
        expect(order.amount).toBe(giftCardAmount(order.package!, order.people, order.currency));
        expect(order.amount).toBeGreaterThanOrEqual(GIFT_CARD_MIN_AMOUNT * 100);
        expect(order.amount).toBeLessThanOrEqual(GIFT_CARD_MAX_AMOUNT * 100);
      }),
    );
  });
});

describe('Stripe metadata (properties)', () => {
  it("a valid order goes through Stripe without losing anything (round trip)", () => {
    fc.assert(
      fc.property(orderFields, lang, (fields, l) => {
        const result = parseGiftCardOrder(fields, l);
        fc.pre(result.ok);
        if (!result.ok) return;
        expect(orderFromMetadata(orderToMetadata(result.order))).toEqual(result.order);
      }),
    );
  });

  it('respects the Stripe limits: at most 50 keys of 40 characters and values of 500', () => {
    fc.assert(
      fc.property(orderFields, lang, (fields, l) => {
        const result = parseGiftCardOrder(fields, l);
        fc.pre(result.ok);
        if (!result.ok) return;
        const metadata = orderToMetadata(result.order);
        expect(Object.keys(metadata).length).toBeLessThanOrEqual(50);
        for (const [key, value] of Object.entries(metadata)) {
          expect(key.length).toBeLessThanOrEqual(40);
          expect(value.length, key).toBeLessThanOrEqual(500);
        }
      }),
    );
  });

  it('arbitrary metadata gives an order with a valid amount or null, without throwing', () => {
    fc.assert(
      fc.property(fc.dictionary(fc.string({ maxLength: 20 }), fc.string()), (metadata) => {
        const order = orderFromMetadata(metadata);
        if (order) expect(order.amount).toBeGreaterThanOrEqual(GIFT_CARD_MIN_AMOUNT * 100);
      }),
    );
  });
});

describe('gift card codes and texts (properties)', () => {
  it('the code always has the MR-XXXX-XXXX format, without ambiguous characters', () => {
    fc.assert(
      fc.property(fc.infiniteStream(fc.nat()), (numbers) => {
        const iterator = numbers[Symbol.iterator]();
        const code = generateVoucherCode((max) => iterator.next().value % max);
        expect(code).toMatch(/^MR-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
      }),
    );
  });

  it('text printable on the PDF is stable: cleaning it twice changes nothing', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme' }), (value) => {
        const once = printableText(value);
        expect(printableText(once)).toBe(once);
        expect(once).not.toMatch(/\s{2}|^\s|\s$/);
      }),
    );
  });
});
