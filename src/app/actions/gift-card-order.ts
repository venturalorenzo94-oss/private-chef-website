'use server';

import { sendEmail } from '@/lib/gift-card-email';
import { isLikelyBot } from '@/lib/gift-card-antibot';
import { limitOrder } from '@/lib/gift-card-limits';
import {
  chefOrderEmail,
  hasPaymentDetails,
  paymentDetails,
  paymentLines,
  transferEmail,
} from '@/lib/gift-card-manual';
import { adminPagePath, orderSecret } from '@/lib/gift-card-admin-auth';
import { createPendingVoucher, deleteVoucher, voucherStore } from '@/lib/gift-card-vouchers';
import { giftCardFields, parseGiftCardOrder, type GiftCardOrderField } from '@/lib/gift-cards';
import { clientIpHash } from '@/lib/client-ip';
import { isLocale } from '@/lib/i18n/config';
import { getBaseUrl } from '@/lib/site-url';
import { startGiftCardCheckout } from './gift-card';

/** Esito dell'invio del modulo gift card, per ogni modo di pagamento. */
export type GiftCardFormState =
  | { status: 'idle' | 'invalid' | 'unavailable'; invalid: GiftCardOrderField[] }
  /** Bonifico / TWINT: troppi ordini oggi (da questo indirizzo o in totale). */
  | { status: 'limited'; invalid: GiftCardOrderField[] }
  /** Bonifico / TWINT: dati per il pagamento, mostrati anche nella pagina. */
  | { status: 'transfer'; invalid: GiftCardOrderField[]; email: string; lines: Array<[string, string]> };

/**
 * Invio del modulo gift card. Con la carta passa a Stripe (`startGiftCardCheckout`); con bonifico /
 * TWINT valida l'ordine allo stesso modo (importo ricalcolato qui), registra la gift card in attesa
 * di pagamento, invia i dati per il pagamento e manda a Marco il link alla pagina di gestione da
 * cui confermarlo e far partire la gift card.
 */
export async function submitGiftCardOrder(_prev: GiftCardFormState, formData: FormData): Promise<GiftCardFormState> {
  // Invii automatici (campo trappola compilato o modulo inviato in pochi istanti): nessun effetto.
  if (isLikelyBot(formData)) return { status: 'invalid', invalid: [] };

  const method = formData.get('paymentMethod');
  if (method === 'card') return startGiftCardCheckout({ status: 'idle', invalid: [] }, formData);
  if (method !== 'transfer') return { status: 'invalid', invalid: [] };

  const langValue = formData.get('lang');
  const lang = isLocale(langValue) ? langValue : 'it';
  const parsed = parseGiftCardOrder(giftCardFields(formData), lang);
  if (!parsed.ok) return { status: 'invalid', invalid: parsed.invalid };

  const secret = orderSecret();
  if (!secret) {
    console.error('[gift card] GIFT_CARD_SECRET mancante o troppo corta: ordini manuali non disponibili.');
    return { status: 'unavailable', invalid: [] };
  }

  const now = new Date();
  // Limite giornaliero: è l'unico percorso che invia e-mail prima del pagamento.
  const limit = await limitOrder(await clientIpHash(secret), now);
  if (limit !== 'ok') return { status: 'limited', invalid: [] };

  const details = paymentDetails();
  let data;
  try {
    const store = await voucherStore();
    data = await createPendingVoucher(store, parsed.order, now);
    try {
      await sendEmail(transferEmail(data, details));
    } catch (error) {
      // Chi compra non ha ricevuto i dati di pagamento (né il codice): l'ordine non resta in sospeso.
      await deleteVoucher(store, data.code).catch(() => undefined);
      throw error;
    }
  } catch (error) {
    console.error('[gift card] ordine con bonifico non registrato o e-mail a chi compra non inviata', error);
    return { status: 'unavailable', invalid: [] };
  }

  try {
    await sendEmail(chefOrderEmail(data, `${getBaseUrl()}${adminPagePath(data.code)}`));
  } catch (error) {
    // Chi compra ha già codice e dati di pagamento: l'ordine resta valido e compare comunque tra
    // le gift card in attesa nella pagina di gestione di Marco.
    console.error(`[gift card] notifica a Marco dell'ordine ${data.code} non inviata`, error);
  }
  return {
    status: 'transfer',
    invalid: [],
    email: parsed.order.buyerEmail,
    lines: hasPaymentDetails(details) ? paymentLines(data, details) : [],
  };
}

