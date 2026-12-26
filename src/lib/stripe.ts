import Stripe from 'stripe';
import { sendEmail } from './gift-card-email';
import type { FulfillmentDeps } from './gift-card-fulfillment';
import { loadGiftCardLogo } from './gift-card-logo';
import { voucherStore } from './gift-card-vouchers';

/** Solo lato server: la chiave segreta non deve mai arrivare al browser. */
let client: Stripe | null = null;

/** Client Stripe, o `null` se `STRIPE_SECRET_KEY` non è impostata (pagamenti non disponibili). */
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  client ??= new Stripe(key);
  return client;
}

/** Dipendenze reali della consegna gift card: elenco delle gift card, Stripe, e-mail con Resend. */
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
