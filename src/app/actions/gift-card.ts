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
 * Crea la Checkout Session di Stripe per la gift card richiesta e porta l'utente al pagamento.
 * L'importo è calcolato qui dal pacchetto scelto e dal numero di persone (prezzo a persona ×
 * persone), la valuta è validata: il browser non può decidere quanto si paga.
 * Raggiungibile anche con POST diretti: tutto ciò che arriva dal browser viene validato qui.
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
    console.error('[gift card] STRIPE_SECRET_KEY non impostata: pagamento non disponibile.');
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
    console.error('[gift card] creazione della sessione di pagamento non riuscita', error);
    return { status: 'unavailable', invalid: [] };
  }
  if (!url) return { status: 'unavailable', invalid: [] };

  // Fuori dal try: `redirect` funziona lanciando un'eccezione.
  redirect(url);
}
