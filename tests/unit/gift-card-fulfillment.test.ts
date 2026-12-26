import { describe, expect, it, vi } from 'vitest';
import type { OutgoingEmail } from '@/lib/gift-card-email';
import { fulfillGiftCard, type FulfillmentDeps, type PaidSession } from '@/lib/gift-card-fulfillment';
import { createVoucherPdf } from '@/lib/gift-card-pdf';
import { getVoucher, listVouchers } from '@/lib/gift-card-vouchers';
import { orderToMetadata, type GiftCardOrder } from '@/lib/gift-cards';
import { memoryJsonStore } from '@/lib/json-store';

const order: GiftCardOrder = {
  package: 'essential',
  people: 3,
  venue: 'Casa a Como',
  currency: 'eur',
  amount: 28500,
  buyerName: 'Luca Verdi',
  buyerEmail: 'luca@esempio.it',
  recipientName: 'Giulia Bianchi',
  message: 'Buon compleanno! 🎉',
  deliverTo: 'buyer',
  recipientEmail: '',
  lang: 'it',
};

function session(overrides: Partial<GiftCardOrder> = {}): PaidSession {
  const merged = { ...order, ...overrides };
  return {
    id: 'cs_test_123',
    paymentStatus: 'paid',
    paymentIntentId: 'pi_test_123',
    metadata: orderToMetadata(merged),
    amountTotal: merged.amount,
    currency: merged.currency,
  };
}

/** Finto Stripe/Resend: elenco delle gift card in memoria, e-mail raccolte in un array. */
function fakeDeps(failOn?: (email: OutgoingEmail) => boolean) {
  const store = memoryJsonStore();
  const tagged: Record<string, string> = {};
  const sent: OutgoingEmail[] = [];
  const deps: FulfillmentDeps = {
    store,
    tagPayment: async (id, code) => void (tagged[id] = code),
    sendEmail: vi.fn(async (email: OutgoingEmail) => {
      if (failOn?.(email)) throw new Error('invio fallito');
      sent.push(email);
    }),
    loadLogo: async () => undefined,
    now: () => new Date('2026-11-19T10:00:00Z'),
  };
  /** Codice della (unica) gift card registrata. */
  const code = async () => (await listVouchers(store))[0]?.code;
  return { deps, store, tagged, sent, code };
}

describe('fulfillGiftCard', () => {
  it('invia la gift card a chi compra e la notifica a Marco', async () => {
    const { deps, store, tagged, sent, code } = fakeDeps();
    expect(await fulfillGiftCard(session(), deps)).toBe('sent');

    const voucher = await code();
    expect(voucher).toMatch(/^MR-/);
    const record = await getVoucher(store, voucher);
    expect(record).toMatchObject({ status: 'paid', source: 'stripe', paymentRef: 'cs_test_123' });
    expect(record?.expires).toBe('2027-11-19T10:00:00.000Z');
    expect(record?.emails.buyer).toBe('2026-11-19T10:00:00.000Z');
    // Codice copiato anche su Stripe, per cercarlo dalla dashboard.
    expect(tagged.pi_test_123).toBe(voucher);

    expect(sent.map((e) => e.to)).toEqual(['luca@esempio.it', 'chef@example.com']);
    expect(sent[0].text).toContain('Cena per 3 persone · Essential · Casa a Como · 285\u00a0€');
    expect(sent[0].text).toContain(voucher);
    expect(sent[0].attachments?.[0].filename).toBe(`gift-card-${voucher}.pdf`);
    expect(sent[1].subject).toContain(voucher);
    expect(sent[1].text).toContain('Persone: 3');
    expect(sent[1].text).toContain('Pacchetto: Essential');
    expect(sent[1].text).toContain('Luogo: Casa a Como');
  });

  it('consegna al destinatario: tre e-mail, importo nella valuta della sessione', async () => {
    const { deps, sent } = fakeDeps();
    await fulfillGiftCard(
      session({ deliverTo: 'recipient', recipientEmail: 'giulia@esempio.it', lang: 'en', currency: 'chf', amount: 30000 }),
      deps,
    );
    expect(sent.map((e) => e.to)).toEqual([
      'giulia@esempio.it',
      'luca@esempio.it',
      'chef@example.com',
    ]);
    expect(sent[0].subject).toBe('Luca Verdi has given you a chef’s dinner');
    expect(sent[2].text).toContain('CHF\u00a0300');
  });

  it('è idempotente: un evento ripetuto non reinvia nulla', async () => {
    const { deps, sent } = fakeDeps();
    await fulfillGiftCard(session(), deps);
    expect(await fulfillGiftCard(session(), deps)).toBe('already-sent');
    expect(sent).toHaveLength(2);
  });

  it('due eventi contemporanei: una sola gift card, ogni e-mail una volta', async () => {
    const { deps, store, sent } = fakeDeps();
    await Promise.all([fulfillGiftCard(session(), deps), fulfillGiftCard(session(), deps)]);
    expect(await listVouchers(store)).toHaveLength(1);
    expect(sent.map((e) => e.to).sort()).toEqual(['chef@example.com', 'luca@esempio.it']);
  });

  it('dopo un errore riprova solo le e-mail mancanti, con lo stesso codice', async () => {
    let fail = true;
    const { deps, sent, code } = fakeDeps((email) => fail && email.to === 'chef@example.com');
    await expect(fulfillGiftCard(session(), deps)).rejects.toThrow('invio fallito');
    const first = await code();

    fail = false;
    expect(await fulfillGiftCard(session(), deps)).toBe('sent');
    expect(sent.map((e) => e.to)).toEqual(['luca@esempio.it', 'chef@example.com']);
    expect(await code()).toBe(first);
  });

  it('la consegna prosegue anche se il codice non si copia su Stripe', async () => {
    const { deps, sent } = fakeDeps();
    deps.tagPayment = async () => {
      throw new Error('Stripe non raggiungibile');
    };
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await fulfillGiftCard(session(), deps)).toBe('sent');
    expect(sent).toHaveLength(2);
  });

  it('ignora pagamenti non completati e sessioni che non sono gift card', async () => {
    const { deps, sent } = fakeDeps();
    expect(await fulfillGiftCard({ ...session(), paymentStatus: 'unpaid' }, deps)).toBe('not-paid');
    expect(await fulfillGiftCard({ ...session(), metadata: {} }, deps)).toBe('not-a-gift-card');
    expect(sent).toHaveLength(0);
  });
});

describe('createVoucherPdf', () => {
  it('genera un PDF anche con caratteri non stampabili (emoji, cirillico)', async () => {
    const pdf = await createVoucherPdf({
      heading: 'Gift card',
      subtitle: 'Marco Rossi · Chef privato',
      title: 'Cena per 4 persone',
      details: 'Signature · Casa a Como · 390 €',
      forLabel: 'Per',
      recipient: 'Анна 🎉',
      fromLabel: 'Da',
      buyer: 'Luca',
      message: 'x '.repeat(150),
      codeLabel: 'Codice',
      code: 'MR-ABCD-2345',
      validUntil: 'Valida fino al 19 novembre 2027',
      howTo: 'Per prenotare scrivi a Marco',
    });
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe('%PDF-');
  });
});

describe('buildVoucherPdf', () => {
  it('con un pacchetto: prima la grafica del pacchetto, poi la pagina con i dettagli', async () => {
    const { PDFDocument } = await import('pdf-lib');
    const { buildVoucherPdf } = await import('@/lib/gift-card-fulfillment');
    const withArt = await PDFDocument.load(await buildVoucherPdf(order, 'MR-ABCD-EFGH', new Date('2027-11-19'), undefined));
    expect(withArt.getPageCount()).toBe(2);
    // Prima pagina con le proporzioni della grafica (945×623), larga come un A5.
    const { width, height } = withArt.getPage(0).getSize();
    expect(width).toBe(595);
    expect(height).toBeCloseTo((595 * 623) / 945, 1);

    // Ordini precedenti ai pacchetti: solo la pagina disegnata.
    const legacy = await PDFDocument.load(
      await buildVoucherPdf({ ...order, package: null }, 'MR-ABCD-EFGH', new Date('2027-11-19'), undefined),
    );
    expect(legacy.getPageCount()).toBe(1);
  });
});
