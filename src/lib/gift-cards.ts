import { CHEF_BASE, distanceKm, MAX_SERVICE_KM } from './geo';
import type { Locale } from './i18n/config';

/** Cryptographically secure random integer in [0, max), without bias (max ≤ 256). */
function randomInt(max: number): number {
  const limit = 256 - (256 % max);
  const byte = new Uint8Array(1);
  do globalThis.crypto.getRandomValues(byte);
  while (byte[0] >= limit);
  return byte[0] % max;
}

/** Minimum number of people: dinner is for at least two. */
export const GIFT_CARD_MIN_PEOPLE = 2;

/** Accepted currencies (lowercase ISO codes, as Stripe wants them). */
export const GIFT_CARD_CURRENCIES = ['eur', 'chf'] as const;
export type GiftCardCurrency = (typeof GIFT_CARD_CURRENCIES)[number];

/** Gift card packages (names and descriptions in the dictionaries, `giftCard.packages`). */
export const GIFT_CARD_PACKAGES = ['essential', 'signature', 'prestige'] as const;
export type GiftCardPackage = (typeof GIFT_CARD_PACKAGES)[number];

/**
 * Price per person of each package by currency, in whole units (€ and CHF). They are the menus of
 * the Private dinner page (`servicePage.menus`): 4 courses, 6 courses, 6 courses with wines. A test
 * checks that they stay aligned with the prices shown on that page.
 *
 * TO CONFIRM WITH MARCO: the CHF prices are provisional (for now the same as the euro ones).
 */
export const GIFT_CARD_PACKAGE_PRICES: Record<GiftCardPackage, Record<GiftCardCurrency, number>> = {
  essential: { eur: 95, chf: 95 },
  signature: { eur: 130, chf: 130 },
  prestige: { eur: 230, chf: 230 },
};

/** Minimum and maximum gift card amount, in whole units (e.g. 50 → 50 € / 50 CHF). */
export const GIFT_CARD_MIN_AMOUNT = 50;
export const GIFT_CARD_MAX_AMOUNT = 10000;

export const isGiftCardPackage = (value: string): value is GiftCardPackage =>
  GIFT_CARD_PACKAGES.includes(value as GiftCardPackage);

/** Package price per person in cents, in the given currency. */
export function packagePrice(pkg: GiftCardPackage, currency: GiftCardCurrency): number {
  return GIFT_CARD_PACKAGE_PRICES[pkg][currency] * 100;
}

/** Gift card amount in cents: package price per person × people, in the given currency. */
export function giftCardAmount(pkg: GiftCardPackage, people: number, currency: GiftCardCurrency): number {
  return packagePrice(pkg, currency) * people;
}

/** Validity of the gift card from the purchase date. */
export const GIFT_CARD_VALIDITY_MONTHS = 12;

/**
 * Maximum length of the personal message: fits in 3 lines on the PDF (and in the 500 characters of
 * Stripe metadata).
 */
export const MESSAGE_MAX_LENGTH = 200;

/** Maximum length of the dinner location (free text). */
export const TEXT_MAX_LENGTH = 80;

export function formatPrice(amount: number, currency: GiftCardCurrency, lang: Locale): string {
  return new Intl.NumberFormat(lang, {
    style: 'currency',
    currency: currency.toUpperCase(),
    maximumFractionDigits: amount % 100 === 0 ? 0 : 2,
  }).format(amount / 100);
}

/** Purchase data collected by the form on the Gift card page. */
export interface GiftCardOrder {
  /**
   * Chosen package (Essential, Signature, Prestige). `null` only for payments started before
   * packages existed, so the gift card is still issued.
   */
  package: GiftCardPackage | null;
  /** Number of people at the table: 2 or more (the cap comes from the maximum amount). */
  people: number;
  /** Place where the dinner will be held, free text. */
  venue: string;
  currency: GiftCardCurrency;
  /** Gift card value in cents: package price per person × people. */
  amount: number;
  buyerName: string;
  buyerEmail: string;
  recipientName: string;
  message: string;
  /** Who to send the gift card to: the buyer, or directly the recipient. */
  deliverTo: 'buyer' | 'recipient';
  /** Required only with `deliverTo: 'recipient'`. */
  recipientEmail: string;
  lang: Locale;
}

export type GiftCardOrderField =
  | 'package'
  | 'people'
  | 'venue'
  | 'currency'
  | 'buyerName'
  | 'buyerEmail'
  | 'recipientName'
  | 'message'
  | 'recipientEmail';

/** Form fields read by the actions (card or bank transfer / TWINT payment). */
export const GIFT_CARD_FORM_FIELDS = [
  'package',
  'people',
  'venue',
  // Coordinates of the city chosen from the suggestions (hidden fields of the city field).
  'venue-lat',
  'venue-lng',
  'currency',
  'buyerName',
  'buyerEmail',
  'recipientName',
  'message',
  'deliverTo',
  'recipientEmail',
] as const;

/** Form fields as text, ready for `parseGiftCardOrder`. */
export function giftCardFields(formData: FormData): Record<string, string> {
  return Object.fromEntries(GIFT_CARD_FORM_FIELDS.map((name) => [name, String(formData.get(name) ?? '')]));
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Single-line text, without extra spaces (Stripe metadata does not like line breaks). */
const oneLine = (value: string) => value.replaceAll(/\s+/g, ' ').trim();

/** Single-line free text field, cut to the maximum length. */
const freeText = (value: string) => oneLine(value).slice(0, TEXT_MAX_LENGTH);

/**
 * Reads and validates the form fields. Returns the normalized order or the list of invalid fields,
 * in form order. The amount (in cents) is calculated here from the package and the people, never
 * taken from the browser: Stripe charges exactly this value.
 */
export function parseGiftCardOrder(
  fields: Record<string, string>,
  lang: Locale,
): { ok: true; order: GiftCardOrder } | { ok: false; invalid: GiftCardOrderField[] } {
  const invalid: GiftCardOrderField[] = [];
  const pkg = (fields.package ?? '').trim();
  const people = Number.parseInt((fields.people ?? '').trim(), 10);
  const venue = freeText(fields.venue ?? '');
  const lat = Number.parseFloat(fields['venue-lat'] ?? '');
  const lng = Number.parseFloat(fields['venue-lng'] ?? '');
  // City chosen from the suggestions (with coordinates) and within the served area.
  const venueServed =
    Number.isFinite(lat) && Number.isFinite(lng) && distanceKm(CHEF_BASE, { lat, lng }) <= MAX_SERVICE_KM;
  const currency = (fields.currency ?? '').trim().toLowerCase();
  const buyerName = oneLine(fields.buyerName ?? '');
  const buyerEmail = (fields.buyerEmail ?? '').trim();
  const recipientName = oneLine(fields.recipientName ?? '');
  const message = (fields.message ?? '').trim().replaceAll(/\r\n?/g, '\n');
  const deliverTo = fields.deliverTo === 'recipient' ? 'recipient' : 'buyer';
  const recipientEmail = (fields.recipientEmail ?? '').trim();

  if (!isGiftCardPackage(pkg)) invalid.push('package');
  const peopleOk = Number.isInteger(people) && people >= GIFT_CARD_MIN_PEOPLE;
  const currencyOk = GIFT_CARD_CURRENCIES.includes(currency as GiftCardCurrency);
  // Too many people for the maximum accepted amount: the number of people is flagged.
  const amount =
    isGiftCardPackage(pkg) && peopleOk
      ? giftCardAmount(pkg, people, currencyOk ? (currency as GiftCardCurrency) : 'eur')
      : 0;
  if (!peopleOk || amount > GIFT_CARD_MAX_AMOUNT * 100) invalid.push('people');
  if (venue === '' || !venueServed) invalid.push('venue');
  if (!currencyOk) invalid.push('currency');
  if (buyerName === '' || buyerName.length > 100) invalid.push('buyerName');
  if (!EMAIL_PATTERN.test(buyerEmail)) invalid.push('buyerEmail');
  if (recipientName === '' || recipientName.length > 100) invalid.push('recipientName');
  if (message.length > MESSAGE_MAX_LENGTH) invalid.push('message');
  if (deliverTo === 'recipient' && !EMAIL_PATTERN.test(recipientEmail)) invalid.push('recipientEmail');

  if (invalid.length > 0) return { ok: false, invalid };

  return {
    ok: true,
    order: {
      package: pkg as GiftCardPackage,
      people,
      venue,
      currency: currency as GiftCardCurrency,
      amount,
      buyerName,
      buyerEmail,
      recipientName,
      message,
      deliverTo,
      recipientEmail: deliverTo === 'recipient' ? recipientEmail : '',
      lang,
    },
  };
}

/** Package names in the language of the description (from the dictionary's `giftCard.packages`). */
export type GiftCardPackageLabels = Record<GiftCardPackage, { name: string }>;

/**
 * Dinner description, for Stripe, PDF and emails (without final periods). Package names come from
 * the caller: this way this module, also used in the browser, does not import the dictionaries.
 */
export function orderDescription(order: GiftCardOrder, lang: Locale, packages: GiftCardPackageLabels): string {
  return [peopleLabel(order, lang), orderDetails(order, lang, packages)].filter(Boolean).join(' · ');
}

/** Part of the order that makes up the details; `amount: null` = value not given yet (preview). */
export type OrderDetailsInput = Pick<GiftCardOrder, 'venue' | 'currency'> & {
  amount: number | null;
  /** Missing or `null` for orders placed before packages existed. */
  package?: GiftCardPackage | null;
};

/**
 * Dinner details below the gift card title: package, location and value. Without the number of
 * people, which is already the title. Empty parts are skipped.
 */
export function orderDetails(order: OrderDetailsInput, lang: Locale, packages: GiftCardPackageLabels): string {
  const pkg = order.package ? packages[order.package].name : '';
  const price = order.amount === null ? '' : formatPrice(order.amount, order.currency, lang);
  return [pkg, order.venue, price].filter(Boolean).join(' · ');
}

/** "Dinner for 4" in the given language. */
export function peopleLabel(order: Pick<GiftCardOrder, 'people'>, lang: Locale): string {
  const people = order.people.toLocaleString(lang);
  return lang === 'en' ? `Dinner for ${people}` : `Cena per ${people} persone`;
}

/** Order ↔ Stripe metadata (strings only). */
export function orderToMetadata(order: GiftCardOrder): Record<string, string> {
  return {
    package: order.package ?? '',
    people: String(order.people),
    venue: order.venue,
    currency: order.currency,
    amount: String(order.amount),
    buyer_name: order.buyerName,
    buyer_email: order.buyerEmail,
    recipient_name: order.recipientName,
    message: order.message,
    deliver_to: order.deliverTo,
    recipient_email: order.recipientEmail,
    lang: order.lang,
  };
}

export function orderFromMetadata(metadata: Record<string, string> | null | undefined): GiftCardOrder | null {
  if (!metadata) return null;
  const people = Number.parseInt(metadata.people ?? '', 10);
  const amount = Number.parseInt(metadata.amount ?? '', 10);
  const currency = (metadata.currency ?? '').toLowerCase();
  const pkg = metadata.package ?? '';
  const deliverTo = metadata.deliver_to === 'recipient' ? 'recipient' : 'buyer';
  const checked = {
    people: Number.isInteger(people) && people >= GIFT_CARD_MIN_PEOPLE ? people : null,
    amount: Number.isInteger(amount) && amount >= GIFT_CARD_MIN_AMOUNT * 100 ? amount : null,
    currency: GIFT_CARD_CURRENCIES.includes(currency as GiftCardCurrency)
      ? (currency as GiftCardCurrency)
      : null,
  };
  if (checked.people === null || checked.amount === null || checked.currency === null) return null;
  return {
    // Missing package (earlier payments): the gift card is issued anyway.
    package: isGiftCardPackage(pkg) ? pkg : null,
    people: checked.people,
    venue: metadata.venue ?? '',
    currency: checked.currency,
    amount: checked.amount,
    buyerName: metadata.buyer_name ?? '',
    buyerEmail: metadata.buyer_email ?? '',
    recipientName: metadata.recipient_name ?? '',
    message: metadata.message ?? '',
    deliverTo,
    recipientEmail: deliverTo === 'recipient' ? (metadata.recipient_email ?? '') : '',
    lang: metadata.lang === 'en' ? 'en' : 'it',
  };
}

/** Code alphabet: without 0/O, 1/I/L, to avoid reading errors. */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Unique gift card code, e.g. `MR-7K4P-QX2D` (31⁸ ≈ 850 billion combinations). */
export function generateVoucherCode(random: (max: number) => number = randomInt): string {
  const block = () => Array.from({ length: 4 }, () => CODE_ALPHABET[random(CODE_ALPHABET.length)]).join('');
  return `MR-${block()}-${block()}`;
}

/** Expiry date: same date, `GIFT_CARD_VALIDITY_MONTHS` months after purchase. */
export function voucherExpiry(purchase: Date): Date {
  const expiry = new Date(purchase);
  expiry.setMonth(expiry.getMonth() + GIFT_CARD_VALIDITY_MONTHS);
  return expiry;
}
