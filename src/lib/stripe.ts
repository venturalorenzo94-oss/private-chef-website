import Stripe from 'stripe';
import { sendEmail } from './gift-card-email';
import type { FulfillmentDeps } from './gift-card-fulfillment';
import { loadGiftCardLogo } from './gift-card-logo';
import { voucherStore } from './gift-card-vouchers';

/** Server only: the secret key must never reach the browser. */
let client: Stripe | null = null;

/** Stripe client, or `null` if `STRIPE_SECRET_KEY` is not set (payments unavailable). */
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  client ??= new Stripe(key);
  return client;
}

/** Real dependencies of the gift card delivery: gift card list, Stripe, email with Resend. */
export async function fulfillmentDeps(stripe: Stripe): Promise<FulfillmentDeps> {
  return {
    store: await voucherStore(),
    async tagPayment(id, code) {
      await stripe.paymentIntents.update(id, { metadata: { voucher_code: code } });
    },
    sendEmail,
    loadLogo: loadGiftCardLogo,
    now: () => new Date(),
  };
}
