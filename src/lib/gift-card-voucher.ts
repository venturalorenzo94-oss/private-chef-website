import type { VoucherContent } from './gift-card-pdf';
import {
  orderDetails,
  peopleLabel,
  type GiftCardOrder,
  type GiftCardPackageLabels,
  type OrderDetailsInput,
} from './gift-cards';
import type { Locale } from './i18n/config';
import type { Dictionary } from './i18n/dictionaries/it';

/**
 * Gift card texts, shared between the PDF (server) and the preview on the page (browser): the words
 * are always the same and only the drawing changes. No runtime dependency on `pdf-lib` or the
 * dictionaries: the module is also part of the browser bundle.
 */

/** Replaces the `{name}` placeholders of a dictionary text. */
export const fill = (template: string, values: Record<string, string>) =>
  template.replaceAll(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');

/** Expiry date written out in full, e.g. "19 novembre 2027". */
export const formatVoucherDate = (date: Date, lang: Locale) =>
  new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric' }).format(date);

export interface VoucherTexts {
  voucher: Dictionary['giftCard']['voucher'];
  /** Package names, printed in the details. */
  packages: GiftCardPackageLabels;
  /** Marco's contact details printed in the instructions. */
  phone: string;
  email: string;
}

/** Order data printed on the gift card. */
export type VoucherOrder = Pick<GiftCardOrder, 'people' | 'recipientName' | 'buyerName' | 'message' | 'lang'> &
  OrderDetailsInput;

/** Gift card content for an order, already translated and filled in. */
export function voucherContent(order: VoucherOrder, code: string, expires: Date, texts: VoucherTexts): VoucherContent {
  const { voucher } = texts;
  return {
    heading: voucher.heading,
    subtitle: voucher.subtitle,
    title: peopleLabel(order, order.lang),
    details: orderDetails(order, order.lang, texts.packages),
    forLabel: voucher.for,
    recipient: order.recipientName,
    fromLabel: voucher.from,
    buyer: order.buyerName,
    message: order.message,
    codeLabel: voucher.code,
    code,
    validUntil: fill(voucher.validUntil, { date: formatVoucherDate(expires, order.lang) }),
    expiryDate: formatVoucherDate(expires, order.lang),
    messageLabel: voucher.messageLabel,
    bookingLabel: voucher.bookingLabel,
    howTo: fill(voucher.howTo, { phone: texts.phone, email: texts.email }),
  };
}

/** Characters added by Windows-1252 compared to Latin-1 (encoding of the standard PDF fonts). */
const WIN_ANSI_EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');

/**
 * Like the PDF: removes the characters that standard fonts cannot print (emoji, non-Latin
 * alphabets) and collapses spaces, so the preview shows what will really appear.
 */
export function printableText(text: string): string {
  let result = '';
  for (const char of text.normalize('NFC')) {
    const code = char.codePointAt(0) ?? 0;
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WIN_ANSI_EXTRA.has(char) || /\s/.test(char)) {
      result += char;
    }
  }
  return result.replaceAll(/\s+/g, ' ').trim();
}
