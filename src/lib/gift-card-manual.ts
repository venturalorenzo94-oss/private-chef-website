import type { OutgoingEmail } from './gift-card-email';
import type { VoucherRecord } from './gift-card-vouchers';
import { fill, formatVoucherDate } from './gift-card-voucher';
import { formatPrice, orderDescription } from './gift-cards';
import { getDictionary } from './i18n/get-dictionary';

/**
 * Ordini gift card pagati fuori da Stripe, con bonifico o TWINT: istruzioni via e-mail a chi
 * compra e link a Marco alla pagina di gestione (con password) per confermare il pagamento; da lì scarica il PDF o invia la
 * gift card via e-mail (`buildGiftCardEmails`).
 */

/** Dati della gift card usati nelle e-mail e nel riepilogo per Marco. */
export type ManualOrderData = Pick<VoucherRecord, 'order' | 'code' | 'expires'>;

/** Coordinate per il pagamento, da variabili d'ambiente: ognuna è facoltativa. */
export interface PaymentDetails {
  iban: string | null;
  holder: string | null;
  twint: string | null;
}

const env = (name: string) => process.env[name]?.trim() || null;

export function paymentDetails(): PaymentDetails {
  return { iban: env('GIFT_CARD_IBAN'), holder: env('GIFT_CARD_IBAN_HOLDER'), twint: env('GIFT_CARD_TWINT') };
}

export const hasPaymentDetails = (d: PaymentDetails) => Boolean(d.iban || d.twint);

/** Righe «Etichetta: valore» con importo, causale e coordinate (quelle configurate). */
export function paymentLines(data: ManualOrderData, details: PaymentDetails): Array<[label: string, value: string]> {
  const { order } = data;
  const t = getDictionary(order.lang).giftCard.payment;
  const lines: Array<[string, string]> = [
    [t.amount, formatPrice(order.amount, order.currency, order.lang)],
    [t.reference, data.code],
  ];
  if (details.iban) lines.push([t.iban, details.iban]);
  if (details.iban && details.holder) lines.push([t.holder, details.holder]);
  if (details.twint) lines.push([t.twint, details.twint]);
  return lines;
}

/** E-mail a chi compra con i dati per il bonifico / TWINT, nella sua lingua. */
export function transferEmail(data: ManualOrderData, details: PaymentDetails): OutgoingEmail {
  const { order, code } = data;
  const dict = getDictionary(order.lang);
  const t = dict.giftCard.payment;
  const values = {
    name: order.buyerName,
    card: orderDescription(order, order.lang, dict.giftCard.packages.items),
    recipient: order.recipientName,
    email: order.recipientEmail,
    code,
  };
  const pay = hasPaymentDetails(details)
    ? [fill(t.emailPay, values), paymentLines(data, details).map(([label, value]) => `${label}: ${value}`).join('\n')]
    : [t.detailsLater];
  return {
    to: order.buyerEmail,
    subject: fill(t.emailSubject, values),
    text: [
      fill(t.emailIntro, values),
      fill(t.emailOrder, values),
      ...pay,
      fill(order.deliverTo === 'recipient' ? t.emailAfterRecipient : t.emailAfter, values),
      dict.giftCard.email.signature,
    ].join('\n\n'),
    replyTo: dict.footer.email,
  };
}

/** Riepilogo dell'ordine per Marco, sempre in italiano. */
export function orderSummaryLines(data: ManualOrderData): string[] {
  const { order } = data;
  const it = getDictionary('it');
  return [
    `Codice: ${data.code}`,
    `Importo: ${formatPrice(order.amount, order.currency, 'it')}`,
    ...(order.package ? [`Pacchetto: ${it.giftCard.packages.items[order.package].name}`] : []),
    `Persone: ${order.people}`,
    `Città: ${order.venue}`,
    `Acquirente: ${order.buyerName} <${order.buyerEmail}>`,
    `Per: ${order.recipientName}${order.recipientEmail ? ` <${order.recipientEmail}>` : ''}`,
    `Da inviare a: ${order.deliverTo === 'recipient' ? 'chi la riceve' : 'chi l’ha acquistata'}`,
    ...(order.message ? [`Messaggio: ${order.message}`] : []),
    `Valida fino al: ${formatVoucherDate(new Date(data.expires), 'it')}`,
    `Lingua: ${order.lang}`,
  ];
}

/** Notifica a Marco di un ordine con bonifico / TWINT, con il link per confermare il pagamento. */
export function chefOrderEmail(data: ManualOrderData, manageUrl: string): OutgoingEmail {
  const chefEmail = getDictionary('it').footer.email;
  return {
    to: chefEmail,
    subject: `Nuovo ordine gift card da pagare: ${data.code}`,
    text: [
      `Nuovo ordine di gift card con pagamento tramite bonifico o TWINT (causale ${data.code}).`,
      orderSummaryLines(data).join('\n'),
      `Quando ricevi il pagamento apri questo link e premi «Pagamento ricevuto»: la gift card parte in automatico.\n${manageUrl}`,
    ].join('\n\n'),
    replyTo: data.order.buyerEmail,
  };
}
