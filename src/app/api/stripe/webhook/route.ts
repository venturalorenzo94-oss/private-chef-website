import type Stripe from 'stripe';
import { fulfillGiftCard } from '@/lib/gift-card-fulfillment';
import { fulfillmentDeps, getStripe } from '@/lib/stripe';

/** Eventi che confermano un pagamento (il secondo per i metodi con conferma differita). */
const PAID_EVENTS = new Set(['checkout.session.completed', 'checkout.session.async_payment_succeeded']);

/**
 * Webhook di Stripe: verifica la firma e, a pagamento confermato, consegna la gift card.
 * Una risposta diversa da 2xx fa ripetere l'evento a Stripe (fino a 3 giorni): la consegna è
 * idempotente (elenco delle gift card con scritture condizionali), quindi i tentativi successivi,
 * anche contemporanei, non duplicano codici né e-mail.
 */
export async function POST(request: Request): Promise<Response> {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) {
    console.error('[gift card] STRIPE_SECRET_KEY o STRIPE_WEBHOOK_SECRET non impostate.');
    return new Response('Not configured', { status: 500 });
  }

  const signature = request.headers.get('stripe-signature');
  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature ?? '', secret);
  } catch {
    return new Response('Invalid signature', { status: 400 });
  }

  if (!PAID_EVENTS.has(event.type)) return new Response(null, { status: 204 });

  const session = event.data.object as Stripe.Checkout.Session;
  try {
    const result = await fulfillGiftCard(
      {
        id: session.id,
        paymentStatus: session.payment_status,
        paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent?.id ?? null),
        metadata: session.metadata,
        amountTotal: session.amount_total,
        currency: session.currency ?? null,
      },
      await fulfillmentDeps(stripe),
    );
    console.info(`[gift card] ${session.id}: ${result}`);
    return Response.json({ result });
  } catch (error) {
    console.error(`[gift card] consegna non riuscita per ${session.id}`, error);
    return new Response('Fulfillment failed', { status: 500 });
  }
}
