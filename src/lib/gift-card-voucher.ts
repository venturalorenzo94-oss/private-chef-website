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
 * Testi della gift card, condivisi tra il PDF (server) e l'anteprima nella pagina (browser):
 * così le parole sono sempre le stesse e cambia solo il disegno. Nessuna dipendenza da
 * `pdf-lib` o dai dizionari a runtime: il modulo entra anche nel bundle del browser.
 */

/** Sostituisce i segnaposto `{nome}` di un testo del dizionario. */
export const fill = (template: string, values: Record<string, string>) =>
  template.replaceAll(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');

/** Data di scadenza per esteso, es. «19 novembre 2027». */
export const formatVoucherDate = (date: Date, lang: Locale) =>
  new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric' }).format(date);

export interface VoucherTexts {
  voucher: Dictionary['giftCard']['voucher'];
  /** Nomi dei pacchetti, stampati nei dettagli. */
  packages: GiftCardPackageLabels;
  /** Contatti di Marco stampati nelle istruzioni. */
  phone: string;
  email: string;
}

/** Dati dell'ordine stampati sulla gift card. */
export type VoucherOrder = Pick<GiftCardOrder, 'people' | 'recipientName' | 'buyerName' | 'message' | 'lang'> &
  OrderDetailsInput;

/** Contenuto della gift card per un ordine, già tradotto e compilato. */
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

/** Caratteri aggiunti da Windows-1252 rispetto a Latin-1 (codifica dei font standard del PDF). */
const WIN_ANSI_EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');

/**
 * Come il PDF: toglie i caratteri che i font standard non stampano (emoji, alfabeti non
 * latini) e compatta gli spazi, così l'anteprima mostra quello che comparirà davvero.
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
