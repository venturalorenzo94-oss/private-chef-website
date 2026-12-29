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

/** Result of submitting the gift card form, for every payment method. */
export type GiftCardFormState =
  | { status: 'idle' | 'invalid' | 'unavailable'; invalid: GiftCardOrderField[] }
  /** Bank transfer / TWINT: too many orders today (from this address or in total). */
  | { status: 'limited'; invalid: GiftCardOrderField[] }
  /** Bank transfer / TWINT: payment details, also shown on the page. */
  | { status: 'transfer'; invalid: GiftCardOrderField[]; email: string; lines: Array<[string, string]> };

/**
 * Submits the gift card form. With a card it hands over to Stripe (`startGiftCardCheckout`); with
 * bank transfer / TWINT it validates the order the same way (amount recalculated here), records the
 * gift card as awaiting payment, sends the payment details and gives Marco the link to the
 * management page, from which he confirms the payment and sends the gift card.
 */
export async function submitGiftCardOrder(_prev: GiftCardFormState, formData: FormData): Promise<GiftCardFormState> {
  // Automated submissions (trap field filled in, or form sent within moments): no effect.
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
    console.error('[gift card] GIFT_CARD_SECRET missing or too short: manual orders unavailable.');
    return { status: 'unavailable', invalid: [] };
  }

  const now = new Date();
  // Daily limit: this is the only path that sends emails before payment.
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
      // The buyer did not receive the payment details (nor the code): the order is not left
      // pending.
      await deleteVoucher(store, data.code).catch(() => undefined);
      throw error;
    }
  } catch (error) {
    console.error('[gift card] bank transfer order not recorded or email to the buyer not sent', error);
    return { status: 'unavailable', invalid: [] };
  }

  try {
    await sendEmail(chefOrderEmail(data, `${getBaseUrl()}${adminPagePath(data.code)}`));
  } catch (error) {
    // The buyer already has the code and payment details: the order stays valid and still appears
    // among the pending gift cards on Marco's management page.
    console.error(`[gift card] notification to Marco for order ${data.code} not sent`, error);
  }
  return {
    status: 'transfer',
    invalid: [],
    email: parsed.order.buyerEmail,
    lines: hasPaymentDetails(details) ? paymentLines(data, details) : [],
  };
}

