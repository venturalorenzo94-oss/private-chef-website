import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OutgoingEmail } from '@/lib/gift-card-email';
import {
  allEmailsSent,
  createPendingVoucher,
  getVoucher,
  isVoucherExpired,
  listVouchers,
  markVoucherPaid,
  normalizeVoucherCode,
  redeemVoucher,
  SENDING_TIMEOUT_MS,
  sendVoucherEmailsOnce,
  unredeemVoucher,
  updateVoucher,
  voucherForStripeSession,
} from '@/lib/gift-card-vouchers';
import type { GiftCardOrder } from '@/lib/gift-cards';
import { fileJsonStore, memoryJsonStore, type JsonStore } from '@/lib/json-store';

const order: GiftCardOrder = {
  package: 'signature',
  people: 2,
  venue: 'Lugano, Ticino, Svizzera',
  currency: 'chf',
  amount: 26000,
  buyerName: 'Luca Verdi',
  buyerEmail: 'luca@esempio.it',
  recipientName: 'Giulia',
  message: '',
  deliverTo: 'buyer',
  recipientEmail: '',
  lang: 'it',
};

const now = new Date('2026-12-20T10:00:00Z');

const email = (to: string): OutgoingEmail => ({ to, subject: 'Gift card', text: 'Ciao' });
const emails = { buyer: email('luca@esempio.it'), chef: email('marco@esempio.it'), recipient: null };

/** Generatore che restituisce sempre lo stesso codice (MR-AAAA-AAAA) le prime `times` volte. */
function repeating(times: number) {
  let calls = 0;
  return () => (calls++ < times * 8 ? 0 : (calls % 30) + 1);
}

describe('archivi JSON con scritture condizionali', () => {
  const dirs: string[] = [];
  afterEach(async () => {
    await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
  });

  async function stores(): Promise<Array<[string, JsonStore]>> {
    const dir = await mkdtemp(path.join(tmpdir(), 'gift-cards-'));
    dirs.push(dir);
    return [
      ['memoria', memoryJsonStore()],
      ['file', fileJsonStore(dir)],
    ];
  }

  it('create non sovrascrive, replace solo con l’etag dell’ultima lettura', async () => {
    for (const [, store] of await stores()) {
      expect(await store.create('voucher/A', { n: 1 })).not.toBeNull();
      expect(await store.create('voucher/A', { n: 2 })).toBeNull();

      const first = await store.get<{ n: number }>('voucher/A');
      expect(first?.value).toEqual({ n: 1 });
      expect(await store.replace('voucher/A', { n: 3 }, first!.etag)).not.toBeNull();
      // Etag vecchio: qualcun altro ha scritto nel frattempo.
      expect(await store.replace('voucher/A', { n: 4 }, first!.etag)).toBeNull();
      expect((await store.get<{ n: number }>('voucher/A'))?.value).toEqual({ n: 3 });

      await store.create('stripe/cs_1', {});
      expect((await store.list('voucher/')).sort()).toEqual(['voucher/A']);
      await store.delete('voucher/A');
      expect(await store.get('voucher/A')).toBeNull();
    }
  });
});

describe('elenco delle gift card', () => {
  it('ordine con bonifico: in attesa, poi pagata, usata e di nuovo valida', async () => {
    const store = memoryJsonStore();
    const record = await createPendingVoucher(store, order, now);
    expect(record).toMatchObject({ status: 'pending', source: 'transfer', expires: '2027-12-20T10:00:00.000Z' });
    expect(record.code).toMatch(/^MR-[A-Z2-9]{4}-[A-Z2-9]{4}$/);

    const later = new Date('2026-12-22T09:00:00Z');
    expect((await markVoucherPaid(store, record.code, later))?.changed).toBe(true);
    // Già pagata: nessun cambiamento, la data di pagamento resta la prima.
    expect((await markVoucherPaid(store, record.code, new Date()))?.changed).toBe(false);
    expect((await getVoucher(store, record.code))?.paidAt).toBe(later.toISOString());

    expect((await redeemVoucher(store, record.code, later))?.record.status).toBe('redeemed');
    expect((await redeemVoucher(store, record.code, later))?.changed).toBe(false);
    const undone = await unredeemVoucher(store, record.code);
    expect(undone?.record.status).toBe('paid');
    expect(undone?.record.redeemedAt).toBeUndefined();
  });

  it('una gift card in attesa non si può segnare come usata', async () => {
    const store = memoryJsonStore();
    const record = await createPendingVoucher(store, order, now);
    expect((await redeemVoucher(store, record.code, now))?.changed).toBe(false);
    expect(await redeemVoucher(store, 'MR-NONE-XIST', now)).toBeNull();
  });

  it('con un codice già usato ne genera un altro', async () => {
    const store = memoryJsonStore();
    const first = await createPendingVoucher(store, order, now, repeating(2));
    const second = await createPendingVoucher(store, order, now, repeating(2));
    expect(first.code).toBe('MR-AAAA-AAAA');
    expect(second.code).not.toBe(first.code);
    expect(await listVouchers(store)).toHaveLength(2);
  });

  it('una sessione Stripe ha sempre la stessa gift card, anche con eventi contemporanei', async () => {
    const store = memoryJsonStore();
    const [a, b] = await Promise.all([
      voucherForStripeSession(store, 'cs_1', order, now),
      voucherForStripeSession(store, 'cs_1', order, now),
    ]);
    expect(a.code).toBe(b.code);
    expect(await listVouchers(store)).toHaveLength(1);
    expect((await voucherForStripeSession(store, 'cs_1', order, now)).code).toBe(a.code);
    expect((await voucherForStripeSession(store, 'cs_2', order, now)).code).not.toBe(a.code);
  });

  it('elenca dalle più recenti', async () => {
    const store = memoryJsonStore();
    await createPendingVoucher(store, order, new Date('2026-12-01T10:00:00Z'));
    const newest = await createPendingVoucher(store, order, new Date('2026-12-15T10:00:00Z'));
    expect((await listVouchers(store))[0].code).toBe(newest.code);
  });

  it('modifiche contemporanee non si perdono', async () => {
    const store = memoryJsonStore();
    const record = await createPendingVoucher(store, order, now);
    await Promise.all(
      ['buyer', 'chef'].map((kind) =>
        updateVoucher(store, record.code, (r) => ({ ...r, emails: { ...r.emails, [kind]: 'x' } })),
      ),
    );
    expect((await getVoucher(store, record.code))?.emails).toEqual({ buyer: 'x', chef: 'x' });
  });

  it('scadenza', async () => {
    const store = memoryJsonStore();
    const record = await createPendingVoucher(store, order, now);
    expect(isVoucherExpired(record, new Date('2027-12-19T10:00:00Z'))).toBe(false);
    expect(isVoucherExpired(record, new Date('2027-12-21T10:00:00Z'))).toBe(true);
  });
});

describe('invio delle e-mail una volta sola', () => {
  it('ogni e-mail parte una volta, anche premendo di nuovo o in contemporanea', async () => {
    const store = memoryJsonStore();
    const { code } = await createPendingVoucher(store, order, now);
    const send = vi.fn(async () => undefined);
    const clock = () => now;

    const [first, second] = await Promise.all([
      sendVoucherEmailsOnce(store, code, emails, send, clock),
      sendVoucherEmailsOnce(store, code, emails, send, clock),
    ]);
    expect([...first, ...second].sort()).toEqual(['luca@esempio.it', 'marco@esempio.it']);
    expect(await sendVoucherEmailsOnce(store, code, emails, send, clock)).toEqual([]);
    expect(send).toHaveBeenCalledTimes(2);
    expect(allEmailsSent((await getVoucher(store, code))!)).toBe(true);
  });

  it('se un invio fallisce, il tentativo dopo riprende da quella e-mail', async () => {
    const store = memoryJsonStore();
    const { code } = await createPendingVoucher(store, order, now);
    const send = vi.fn(async (e: OutgoingEmail) => {
      if (e.to === 'marco@esempio.it') throw new Error('Resend non risponde');
    });
    await expect(sendVoucherEmailsOnce(store, code, emails, send, () => now)).rejects.toThrow('Resend');
    const record = await getVoucher(store, code);
    expect(record?.emails.buyer).toBe(now.toISOString());
    expect(record?.emails.chef).toBeUndefined();
    expect(allEmailsSent(record!)).toBe(false);

    send.mockImplementation(async () => undefined);
    expect(await sendVoucherEmailsOnce(store, code, emails, send, () => now)).toEqual(['marco@esempio.it']);
  });

  it('un invio rimasto «in corso» (richiesta interrotta) si riprende dopo il timeout', async () => {
    const store = memoryJsonStore();
    const { code } = await createPendingVoucher(store, order, now);
    await updateVoucher(store, code, (r) => ({ ...r, emails: { buyer: `sending:${now.toISOString()}` } }));
    const send = vi.fn(async () => undefined);

    const soon = new Date(now.getTime() + 60_000);
    expect(await sendVoucherEmailsOnce(store, code, { buyer: emails.buyer }, send, () => soon)).toEqual([]);
    const late = new Date(now.getTime() + SENDING_TIMEOUT_MS + 1);
    expect(await sendVoucherEmailsOnce(store, code, { buyer: emails.buyer }, send, () => late)).toEqual([
      'luca@esempio.it',
    ]);
  });

  it('con la consegna a chi riceve serve anche quella e-mail', async () => {
    const store = memoryJsonStore();
    const { code } = await createPendingVoucher(
      store,
      { ...order, deliverTo: 'recipient', recipientEmail: 'giulia@esempio.it' },
      now,
    );
    await sendVoucherEmailsOnce(store, code, emails, async () => undefined, () => now);
    expect(allEmailsSent((await getVoucher(store, code))!)).toBe(false);
  });
});

describe('codice digitato da Marco', () => {
  it('maiuscolo, senza spazi, con o senza prefisso e trattini', () => {
    expect(normalizeVoucherCode(' mr-abcd-efgh ')).toBe('MR-ABCD-EFGH');
    expect(normalizeVoucherCode('abcdefgh')).toBe('MR-ABCD-EFGH');
    expect(normalizeVoucherCode('ABCD EFGH')).toBe('MR-ABCD-EFGH');
    expect(normalizeVoucherCode('xyz')).toBe('XYZ');
  });
});
