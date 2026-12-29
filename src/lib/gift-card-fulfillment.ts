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

/** The part of the Stripe Checkout Session needed here. */
export interface PaidSession {
  id: string;
  paymentStatus: string;
  paymentIntentId: string | null;
  metadata: Record<string, string> | null;
  amountTotal: number | null;
  /** Currency code of the session (e.g. `eur`), if present. */
  currency: string | null;
}

/**
 * External dependencies, injected so they can be replaced in tests. The gift card state (code,
 * expiry, emails already sent) lives in the gift card list (`gift-card-vouchers`).
 */
export interface FulfillmentDeps {
  store: JsonStore;
  /** Copies the code to the payment metadata on Stripe, to search for it from the dashboard. */
  tagPayment(paymentIntentId: string, code: string): Promise<void>;
  sendEmail(email: OutgoingEmail): Promise<void>;
  loadLogo(): Promise<Uint8Array | undefined>;
  now(): Date;
}

export type FulfillmentResult = 'sent' | 'already-sent' | 'not-paid' | 'not-a-gift-card';

/**
 * Delivers the gift card after a successful payment: records the code and expiry (only once),
 * creates the PDF and sends the emails to the buyer, to the recipient (if requested) and to Marco.
 * Idempotent: Stripe can repeat the same event, even simultaneously, and each email is sent only
 * once.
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
    // Only a convenience for the dashboard: delivery continues.
    console.error(`[gift card] code not copied to Stripe for ${session.paymentIntentId}`, error);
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

/** Payment received: amount, currency and reference for the notification to Marco. */
export interface GiftCardPayment {
  amount: number;
  currency: GiftCardCurrency;
  /** Line in the notification to Marco, e.g. "Pagamento Stripe: cs_…" (always in Italian). */
  reference: string;
}

/** Gift card PDF, with the same texts as the preview on the page (`voucherContent`). */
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
 * Gift card emails (to the buyer, to the recipient if requested, to Marco) with the PDF attached.
 * Used both after a Stripe payment and when Marco confirms a bank transfer or TWINT payment.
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

  // Notification to Marco, always in Italian.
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
