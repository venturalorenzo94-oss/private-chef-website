'use server';

import { redirect } from 'next/navigation';
import { isLocale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { pagePath } from '@/lib/i18n/paths';
import {
  giftCardFields,
  orderDescription,
  orderToMetadata,
  parseGiftCardOrder,
  type GiftCardOrderField,
} from '@/lib/gift-cards';
import { getBaseUrl } from '@/lib/site-url';
import { getStripe } from '@/lib/stripe';

export interface CheckoutState {
  status: 'idle' | 'invalid' | 'unavailable';
  invalid: GiftCardOrderField[];
}

/**
 * Creates the Stripe Checkout Session for the requested gift card and takes the user to the
 * payment. The amount is calculated here from the chosen package and the number of people (price
 * per person × people) and the currency is validated: the browser cannot decide how much is paid.
 * Can also be reached with direct POST requests: everything coming from the browser is validated
 * here.
 */
export async function startGiftCardCheckout(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const langValue = formData.get('lang');
  const lang = isLocale(langValue) ? langValue : 'it';
  const fields = giftCardFields(formData);

  const parsed = parseGiftCardOrder(fields, lang);
  if (!parsed.ok) return { status: 'invalid', invalid: parsed.invalid };
  const { order } = parsed;

  const stripe = getStripe();
  if (!stripe) {
    console.error('[gift card] STRIPE_SECRET_KEY not set: payment unavailable.');
    return { status: 'unavailable', invalid: [] };
  }

  const { giftCard } = getDictionary(lang);
  const description = orderDescription(order, lang, giftCard.packages.items);
  const page = `${getBaseUrl()}${pagePath(lang, 'giftCard')}`;
  const metadata = orderToMetadata(order);

  let url: string | null;
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      locale: lang,
      customer_email: order.buyerEmail,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: order.currency,
            unit_amount: order.amount,
            product_data: { name: giftCard.stripeProduct, description },
          },
        },
      ],
      metadata,
      payment_intent_data: { metadata, description: `${giftCard.stripeProduct}: ${description}` },
      success_url: `${page}?acquisto=ok`,
      cancel_url: `${page}?acquisto=annullato`,
    });
    url = session.url;
  } catch (error) {
    console.error('[gift card] creating the payment session failed', error);
    return { status: 'unavailable', invalid: [] };
  }
  if (!url) return { status: 'unavailable', invalid: [] };

  // Outside the try: `redirect` works by throwing an exception.
  redirect(url);
}
