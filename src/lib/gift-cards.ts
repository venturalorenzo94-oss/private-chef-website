import { CHEF_BASE, distanceKm, MAX_SERVICE_KM } from './geo';
import type { Locale } from './i18n/config';

/** Intero casuale crittograficamente sicuro in [0, max), senza distorsione (max ≤ 256). */
function randomInt(max: number): number {
  const limit = 256 - (256 % max);
  const byte = new Uint8Array(1);
  do globalThis.crypto.getRandomValues(byte);
  while (byte[0] >= limit);
  return byte[0] % max;
}

/** Numero minimo di persone: la cena è da almeno due. */
export const GIFT_CARD_MIN_PEOPLE = 2;

/** Valute accettate (codici ISO in minuscolo, come li vuole Stripe). */
export const GIFT_CARD_CURRENCIES = ['eur', 'chf'] as const;
export type GiftCardCurrency = (typeof GIFT_CARD_CURRENCIES)[number];

/** Pacchetti della gift card (nomi e descrizioni nei dizionari, `giftCard.packages`). */
export const GIFT_CARD_PACKAGES = ['essential', 'signature', 'prestige'] as const;
export type GiftCardPackage = (typeof GIFT_CARD_PACKAGES)[number];

/**
 * Prezzo a persona di ogni pacchetto per valuta, in unità intere (€ e CHF). Sono i menù della
 * pagina Cena privata (`servicePage.menus`): 4 portate, 6 portate, 6 portate con vini. Un test
 * controlla che restino allineati ai prezzi mostrati in quella pagina.
 *
 * DA CONFERMARE CON MARCO: i prezzi in CHF sono provvisori (per ora uguali a quelli in euro).
 */
export const GIFT_CARD_PACKAGE_PRICES: Record<GiftCardPackage, Record<GiftCardCurrency, number>> = {
  essential: { eur: 95, chf: 95 },
  signature: { eur: 130, chf: 130 },
  prestige: { eur: 230, chf: 230 },
};

/** Importo minimo e massimo della gift card, in unità intere (es. 50 → 50 € / 50 CHF). */
export const GIFT_CARD_MIN_AMOUNT = 50;
export const GIFT_CARD_MAX_AMOUNT = 10000;

export const isGiftCardPackage = (value: string): value is GiftCardPackage =>
  GIFT_CARD_PACKAGES.includes(value as GiftCardPackage);

/** Prezzo a persona del pacchetto in centesimi, nella valuta indicata. */
export function packagePrice(pkg: GiftCardPackage, currency: GiftCardCurrency): number {
  return GIFT_CARD_PACKAGE_PRICES[pkg][currency] * 100;
}

/** Importo della gift card in centesimi: prezzo a persona del pacchetto × persone, nella valuta indicata. */
export function giftCardAmount(pkg: GiftCardPackage, people: number, currency: GiftCardCurrency): number {
  return packagePrice(pkg, currency) * people;
}

/** Validità della gift card dalla data di acquisto. */
export const GIFT_CARD_VALIDITY_MONTHS = 12;

/** Lunghezza massima del messaggio personale: sta in 3 righe sul PDF (e nei 500 caratteri dei metadati Stripe). */
export const MESSAGE_MAX_LENGTH = 200;

/** Lunghezza massima del luogo della cena (testo libero). */
export const TEXT_MAX_LENGTH = 80;

export function formatPrice(amount: number, currency: GiftCardCurrency, lang: Locale): string {
  return new Intl.NumberFormat(lang, {
    style: 'currency',
    currency: currency.toUpperCase(),
    maximumFractionDigits: amount % 100 === 0 ? 0 : 2,
  }).format(amount / 100);
}

/** Dati dell'acquisto raccolti dal modulo della pagina Gift card. */
export interface GiftCardOrder {
  /**
   * Pacchetto scelto (Essential, Signature, Prestige). `null` solo per pagamenti avviati prima
   * dei pacchetti, così la gift card viene comunque emessa.
   */
  package: GiftCardPackage | null;
  /** Numero di persone a tavola: da 2 in su (il tetto viene dall'importo massimo). */
  people: number;
  /** Luogo dove si terrà la cena, testo libero. */
  venue: string;
  currency: GiftCardCurrency;
  /** Valore della gift card in centesimi: prezzo a persona del pacchetto × persone. */
  amount: number;
  buyerName: string;
  buyerEmail: string;
  recipientName: string;
  message: string;
  /** A chi inviare la gift card: a chi la compra o direttamente a chi la riceve. */
  deliverTo: 'buyer' | 'recipient';
  /** Obbligatoria solo con `deliverTo: 'recipient'`. */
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

/** Campi del modulo letti dalle azioni (pagamento con carta o con bonifico / TWINT). */
export const GIFT_CARD_FORM_FIELDS = [
  'package',
  'people',
  'venue',
  // Coordinate della città scelta tra i suggerimenti (campi nascosti del campo città).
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

/** Campi del modulo come testo, pronti per `parseGiftCardOrder`. */
export function giftCardFields(formData: FormData): Record<string, string> {
  return Object.fromEntries(GIFT_CARD_FORM_FIELDS.map((name) => [name, String(formData.get(name) ?? '')]));
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Testo su una riga, senza spazi superflui (i metadati Stripe non amano gli a capo). */
const oneLine = (value: string) => value.replaceAll(/\s+/g, ' ').trim();

/** Campo di testo libero su una riga, tagliato alla lunghezza massima. */
const freeText = (value: string) => oneLine(value).slice(0, TEXT_MAX_LENGTH);

/**
 * Legge e valida i campi del modulo. Restituisce l'ordine normalizzato oppure l'elenco dei campi
 * non validi, nell'ordine del modulo. L'importo (in centesimi) è calcolato qui dal pacchetto e
 * dalle persone, mai preso dal browser: Stripe addebita esattamente questo valore.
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
  // Città scelta tra i suggerimenti (con coordinate) ed entro la zona servita.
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
  // Troppe persone per l'importo massimo accettato: si segnala il numero di persone.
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

/** Nomi dei pacchetti nella lingua della descrizione (da `giftCard.packages` del dizionario). */
export type GiftCardPackageLabels = Record<GiftCardPackage, { name: string }>;

/**
 * Descrizione della cena, per Stripe, PDF ed e-mail (senza punti finali). I nomi dei pacchetti
 * arrivano dal chiamante: così questo modulo, usato anche nel browser, non importa i dizionari.
 */
export function orderDescription(order: GiftCardOrder, lang: Locale, packages: GiftCardPackageLabels): string {
  return [peopleLabel(order, lang), orderDetails(order, lang, packages)].filter(Boolean).join(' · ');
}

/** Parte dell'ordine che compone i dettagli; `amount: null` = valore non ancora indicato (anteprima). */
export type OrderDetailsInput = Pick<GiftCardOrder, 'venue' | 'currency'> & {
  amount: number | null;
  /** Assente o `null` per gli ordini precedenti ai pacchetti. */
  package?: GiftCardPackage | null;
};

/**
 * Dettagli della cena sotto il titolo della gift card: pacchetto, luogo e valore. Senza il numero
 * di persone, che è già il titolo. Le parti vuote vengono saltate.
 */
export function orderDetails(order: OrderDetailsInput, lang: Locale, packages: GiftCardPackageLabels): string {
  const pkg = order.package ? packages[order.package].name : '';
  const price = order.amount === null ? '' : formatPrice(order.amount, order.currency, lang);
  return [pkg, order.venue, price].filter(Boolean).join(' · ');
}

/** «Cena per 4 persone» nella lingua indicata. */
export function peopleLabel(order: Pick<GiftCardOrder, 'people'>, lang: Locale): string {
  const people = order.people.toLocaleString(lang);
  return lang === 'en' ? `Dinner for ${people}` : `Cena per ${people} persone`;
}

/** Ordine ↔ metadati Stripe (solo stringhe). */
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
    // Pacchetto assente (pagamenti precedenti): la gift card si emette lo stesso.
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

/** Alfabeto dei codici: senza 0/O, 1/I/L, per evitare errori di lettura. */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Codice univoco della gift card, es. `MR-7K4P-QX2D` (31⁸ ≈ 850 miliardi di combinazioni). */
export function generateVoucherCode(random: (max: number) => number = randomInt): string {
  const block = () => Array.from({ length: 4 }, () => CODE_ALPHABET[random(CODE_ALPHABET.length)]).join('');
  return `MR-${block()}-${block()}`;
}

/** Data di scadenza: stessa data, `GIFT_CARD_VALIDITY_MONTHS` mesi dopo l'acquisto. */
export function voucherExpiry(purchase: Date): Date {
  const expiry = new Date(purchase);
  expiry.setMonth(expiry.getMonth() + GIFT_CARD_VALIDITY_MONTHS);
  return expiry;
}
