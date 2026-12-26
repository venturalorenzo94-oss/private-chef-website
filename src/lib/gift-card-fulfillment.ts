import { getDictionary } from './i18n/get-dictionary';
import { loadGiftCardArt } from './gift-card-logo';
import { createVoucherPdf } from './gift-card-pdf';
import type { OutgoingEmail } from './gift-card-email';
import { fill, formatVoucherDate, voucherContent } from './gift-card-voucher';
import {
  allEmailsSent,
  sendVoucherEmailsOnce,
  voucherForStripeSession,
} from './gift-card-vouchers';
import {
  formatPrice,
  orderDescription,
  orderFromMetadata,
  type GiftCardCurrency,
  type GiftCardOrder,
} from './gift-cards';
import type { JsonStore } from './json-store';

/** Parte della Checkout Session di Stripe che serve qui. */
export interface PaidSession {
  id: string;
  paymentStatus: string;
  paymentIntentId: string | null;
  metadata: Record<string, string> | null;
  amountTotal: number | null;
  /** Codice valuta della sessione (es. `eur`), se presente. */
  currency: string | null;
}

/**
 * Dipendenze esterne, iniettate per poterle sostituire nei test. Lo stato della gift card
 * (codice, scadenza, e-mail già inviate) vive nell'elenco delle gift card (`gift-card-vouchers`).
 */
export interface FulfillmentDeps {
  store: JsonStore;
  /** Copia il codice nei metadati del pagamento su Stripe, per cercarlo dalla dashboard. */
  tagPayment(paymentIntentId: string, code: string): Promise<void>;
  sendEmail(email: OutgoingEmail): Promise<void>;
  loadLogo(): Promise<Uint8Array | undefined>;
  now(): Date;
}

export type FulfillmentResult = 'sent' | 'already-sent' | 'not-paid' | 'not-a-gift-card';

/**
 * Consegna la gift card dopo un pagamento riuscito: registra (una sola volta) codice e scadenza,
 * crea il PDF e invia le e-mail a chi compra, a chi riceve (se richiesto) e a Marco.
 * Idempotente: Stripe può ripetere lo stesso evento, anche in contemporanea, e ogni e-mail parte
 * una volta sola.
 */
export async function fulfillGiftCard(session: PaidSession, deps: FulfillmentDeps): Promise<FulfillmentResult> {
  if (session.paymentStatus !== 'paid' || !session.paymentIntentId) return 'not-paid';
  const order = orderFromMetadata(session.metadata);
  if (!order) return 'not-a-gift-card';

  const record = await voucherForStripeSession(deps.store, session.id, order, deps.now());
  if (allEmailsSent(record)) return 'already-sent';

  try {
    await deps.tagPayment(session.paymentIntentId, record.code);
  } catch (error) {
    // Solo una comodità per la dashboard: la consegna prosegue.
    console.error(`[gift card] codice non copiato su Stripe per ${session.paymentIntentId}`, error);
  }

  const emails = await buildGiftCardEmails(
    record.order,
    record.code,
    new Date(record.expires),
    {
      amount: session.amountTotal ?? order.amount,
      currency: (session.currency ?? order.currency) as GiftCardCurrency,
      reference: `Pagamento Stripe: ${session.id}`,
    },
    await deps.loadLogo(),
  );
  await sendVoucherEmailsOnce(deps.store, record.code, emails, deps.sendEmail, deps.now);
  return 'sent';
}

/** Pagamento ricevuto: importo, valuta e riferimento per la notifica a Marco. */
export interface GiftCardPayment {
  amount: number;
  currency: GiftCardCurrency;
  /** Riga nella notifica a Marco, es. «Pagamento Stripe: cs_…» o «Bonifico / TWINT confermato». */
  reference: string;
}

/** PDF della gift card, con gli stessi testi dell'anteprima nella pagina (`voucherContent`). */
export async function buildVoucherPdf(
  order: GiftCardOrder,
  code: string,
  expires: Date,
  logo: Uint8Array | undefined,
): Promise<Uint8Array> {
  const dict = getDictionary(order.lang);
  const { phone, email } = dict.footer;
  return createVoucherPdf(
    voucherContent(order, code, expires, {
      voucher: dict.giftCard.voucher,
      packages: dict.giftCard.packages.items,
      phone,
      email,
    }),
    logo,
    order.package ? await loadGiftCardArt(order.package) : undefined,
  );
}

/**
 * E-mail della gift card (a chi compra, a chi riceve se richiesto, a Marco) con il PDF allegato.
 * Usate sia dopo il pagamento con Stripe sia quando Marco conferma un bonifico o un TWINT.
 */
export async function buildGiftCardEmails(
  order: GiftCardOrder,
  code: string,
  expires: Date,
  payment: GiftCardPayment,
  logo: Uint8Array | undefined,
) {
  const dict = getDictionary(order.lang);
  const { email: t } = dict.giftCard;
  const { phone, email: chefEmail } = dict.footer;
  const description = orderDescription(order, order.lang, dict.giftCard.packages.items);
  const date = formatVoucherDate(expires, order.lang);

  const pdf = await buildVoucherPdf(order, code, expires, logo);
  const attachment = { filename: `gift-card-${code}.pdf`, content: pdf };
  const values = {
    name: order.buyerName,
    buyer: order.buyerName,
    recipient: order.recipientName,
    card: description,
    email: order.recipientEmail,
    code,
    date,
    phone,
  };
  const closing = [fill(t.codeLine, values), fill(t.howTo, { phone, email: chefEmail }), t.signature];

  const buyer: OutgoingEmail = {
    to: order.buyerEmail,
    subject: t.buyerSubject,
    text: [
      fill(t.buyerIntro, values),
      fill(order.deliverTo === 'recipient' ? t.buyerSentToRecipient : t.buyerAttached, values),
      ...closing,
    ].join('\n\n'),
    replyTo: chefEmail,
    attachments: [attachment],
  };

  const recipient: OutgoingEmail | null =
    order.deliverTo === 'recipient'
      ? {
          to: order.recipientEmail,
          subject: fill(t.recipientSubject, values),
          text: [
            fill(t.recipientIntro, { ...values, name: order.recipientName }),
            ...(order.message ? [`“${order.message}”`] : []),
            ...closing,
          ].join('\n\n'),
          replyTo: chefEmail,
          attachments: [attachment],
        }
      : null;

  // Notifica per Marco, sempre in italiano.
  const price = formatPrice(payment.amount, payment.currency, 'it');
  const chef: OutgoingEmail = {
    to: chefEmail,
    subject: `Nuova gift card venduta: ${code}`,
    text: [
      `È stata acquistata una gift card «${description}» (${price}).`,
      [
        `Codice: ${code}`,
        `Valida fino al: ${formatVoucherDate(expires, 'it')}`,
        `Acquirente: ${order.buyerName} <${order.buyerEmail}>`,
        `Per: ${order.recipientName}${order.recipientEmail ? ` <${order.recipientEmail}>` : ''}`,
        `Persone: ${order.people}`,
        ...(order.package ? [`Pacchetto: ${getDictionary('it').giftCard.packages.items[order.package].name}`] : []),
        ...(order.venue ? [`Luogo: ${order.venue}`] : []),
        `Inviata a: ${order.deliverTo === 'recipient' ? 'chi la riceve' : 'chi l’ha acquistata'}`,
        `Lingua: ${order.lang}`,
        ...(order.message ? [`Messaggio: ${order.message}`] : []),
        payment.reference,
      ].join('\n'),
      'In allegato la stessa gift card ricevuta dal cliente.',
    ].join('\n\n'),
    replyTo: order.buyerEmail,
    attachments: [attachment],
  };

  return { buyer, recipient, chef };
}
