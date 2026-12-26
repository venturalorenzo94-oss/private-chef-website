import Stripe from 'stripe';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const fulfillGiftCard = vi.fn(async () => 'sent');
vi.mock('@/lib/gift-card-fulfillment', () => ({ fulfillGiftCard }));

const SECRET = 'whsec_test_secret';

function signedRequest(payload: object, secret = SECRET): Request {
  const body = JSON.stringify(payload);
  const header = Stripe.webhooks.generateTestHeaderString({ payload: body, secret });
  return new Request('http://localhost/api/stripe/webhook', {
    method: 'POST',
    headers: { 'stripe-signature': header, 'content-type': 'application/json' },
    body,
  });
}

const completed = {
  id: 'evt_1',
  object: 'event',
  type: 'checkout.session.completed',
  data: {
    object: {
      id: 'cs_test_1',
      object: 'checkout.session',
      payment_status: 'paid',
      payment_intent: 'pi_test_1',
      metadata: { gift_card: 'dinner-2' },
      amount_total: 17000,
    },
  },
};

describe('POST /api/stripe/webhook', () => {
  beforeAll(() => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_dummy');
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', SECRET);
  });
  afterAll(() => vi.unstubAllEnvs());
  beforeEach(() => fulfillGiftCard.mockClear());

  it('rifiuta firme non valide', async () => {
    const { POST } = await import('@/app/api/stripe/webhook/route');
    const response = await POST(signedRequest(completed, 'whsec_altro'));
    expect(response.status).toBe(400);
    expect(fulfillGiftCard).not.toHaveBeenCalled();
  });

  it('consegna la gift card per un pagamento completato', async () => {
    const { POST } = await import('@/app/api/stripe/webhook/route');
    const response = await POST(signedRequest(completed));
    expect(response.status).toBe(200);
    expect(fulfillGiftCard).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'cs_test_1', paymentStatus: 'paid', paymentIntentId: 'pi_test_1' }),
      expect.anything(),
    );
  });

  it('ignora gli altri eventi', async () => {
    const { POST } = await import('@/app/api/stripe/webhook/route');
    const response = await POST(signedRequest({ ...completed, type: 'customer.created' }));
    expect(response.status).toBe(204);
    expect(fulfillGiftCard).not.toHaveBeenCalled();
  });

  it('risponde 500 se la consegna fallisce, così Stripe riprova', async () => {
    fulfillGiftCard.mockRejectedValueOnce(new Error('Resend giù'));
    const { POST } = await import('@/app/api/stripe/webhook/route');
    const response = await POST(signedRequest(completed));
    expect(response.status).toBe(500);
  });
});
