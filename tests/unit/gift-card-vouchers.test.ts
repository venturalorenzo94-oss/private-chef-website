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

/** Generator that always returns the same code (MR-AAAA-AAAA) the first `times` times. */
function repeating(times: number) {
  let calls = 0;
  return () => (calls++ < times * 8 ? 0 : (calls % 30) + 1);
}

describe('JSON stores with conditional writes', () => {
  const dirs: string[] = [];
  afterEach(async () => {
    await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
  });

  async function stores(): Promise<Array<[string, JsonStore]>> {
    const dir = await mkdtemp(path.join(tmpdir(), 'gift-cards-'));
    dirs.push(dir);
    return [
      ['memory', memoryJsonStore()],
      ['file', fileJsonStore(dir)],
    ];
  }

  it('create does not overwrite, replace only with the etag of the last read', async () => {
    for (const [, store] of await stores()) {
      expect(await store.create('voucher/A', { n: 1 })).not.toBeNull();
      expect(await store.create('voucher/A', { n: 2 })).toBeNull();

      const first = await store.get<{ n: number }>('voucher/A');
      expect(first?.value).toEqual({ n: 1 });
      expect(await store.replace('voucher/A', { n: 3 }, first!.etag)).not.toBeNull();
      // Old etag: someone else has written in the meantime.
      expect(await store.replace('voucher/A', { n: 4 }, first!.etag)).toBeNull();
      expect((await store.get<{ n: number }>('voucher/A'))?.value).toEqual({ n: 3 });

      await store.create('stripe/cs_1', {});
      expect((await store.list('voucher/')).sort()).toEqual(['voucher/A']);
      await store.delete('voucher/A');
      expect(await store.get('voucher/A')).toBeNull();
    }
  });
});

describe('gift card list', () => {
  it('bank transfer order: pending, then paid, used and valid again', async () => {
    const store = memoryJsonStore();
    const record = await createPendingVoucher(store, order, now);
    expect(record).toMatchObject({ status: 'pending', source: 'transfer', expires: '2027-12-20T10:00:00.000Z' });
    expect(record.code).toMatch(/^MR-[A-Z2-9]{4}-[A-Z2-9]{4}$/);

    const later = new Date('2026-12-22T09:00:00Z');
    expect((await markVoucherPaid(store, record.code, later))?.changed).toBe(true);
    // Already paid: no change, the payment date stays the first one.
    expect((await markVoucherPaid(store, record.code, new Date()))?.changed).toBe(false);
    expect((await getVoucher(store, record.code))?.paidAt).toBe(later.toISOString());

    expect((await redeemVoucher(store, record.code, later))?.record.status).toBe('redeemed');
    expect((await redeemVoucher(store, record.code, later))?.changed).toBe(false);
    const undone = await unredeemVoucher(store, record.code);
    expect(undone?.record.status).toBe('paid');
    expect(undone?.record.redeemedAt).toBeUndefined();
  });

  it('a pending gift card cannot be marked as used', async () => {
    const store = memoryJsonStore();
    const record = await createPendingVoucher(store, order, now);
    expect((await redeemVoucher(store, record.code, now))?.changed).toBe(false);
    expect(await redeemVoucher(store, 'MR-NONE-XIST', now)).toBeNull();
  });

  it('generates another code if one is already in use', async () => {
    const store = memoryJsonStore();
    const first = await createPendingVoucher(store, order, now, repeating(2));
    const second = await createPendingVoucher(store, order, now, repeating(2));
    expect(first.code).toBe('MR-AAAA-AAAA');
    expect(second.code).not.toBe(first.code);
    expect(await listVouchers(store)).toHaveLength(2);
  });

  it('a Stripe session always has the same gift card, even with simultaneous events', async () => {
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

  it('lists the newest first', async () => {
    const store = memoryJsonStore();
    await createPendingVoucher(store, order, new Date('2026-12-01T10:00:00Z'));
    const newest = await createPendingVoucher(store, order, new Date('2026-12-15T10:00:00Z'));
    expect((await listVouchers(store))[0].code).toBe(newest.code);
  });

  it('simultaneous changes are not lost', async () => {
    const store = memoryJsonStore();
    const record = await createPendingVoucher(store, order, now);
    await Promise.all(
      ['buyer', 'chef'].map((kind) =>
        updateVoucher(store, record.code, (r) => ({ ...r, emails: { ...r.emails, [kind]: 'x' } })),
      ),
    );
    expect((await getVoucher(store, record.code))?.emails).toEqual({ buyer: 'x', chef: 'x' });
  });

  it('expiry', async () => {
    const store = memoryJsonStore();
    const record = await createPendingVoucher(store, order, now);
    expect(isVoucherExpired(record, new Date('2027-12-19T10:00:00Z'))).toBe(false);
    expect(isVoucherExpired(record, new Date('2027-12-21T10:00:00Z'))).toBe(true);
  });
});

describe('sending emails only once', () => {
  it('each email is sent once, even when pressing again or simultaneously', async () => {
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

  it('if a send fails, the next attempt resumes from that email', async () => {
    const store = memoryJsonStore();
    const { code } = await createPendingVoucher(store, order, now);
    const send = vi.fn(async (e: OutgoingEmail) => {
      if (e.to === 'marco@esempio.it') throw new Error('Resend is not responding');
    });
    await expect(sendVoucherEmailsOnce(store, code, emails, send, () => now)).rejects.toThrow('Resend');
    const record = await getVoucher(store, code);
    expect(record?.emails.buyer).toBe(now.toISOString());
    expect(record?.emails.chef).toBeUndefined();
    expect(allEmailsSent(record!)).toBe(false);

    send.mockImplementation(async () => undefined);
    expect(await sendVoucherEmailsOnce(store, code, emails, send, () => now)).toEqual(['marco@esempio.it']);
  });

  it('a send left "in progress" (interrupted request) is resumed after the timeout', async () => {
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

  it('with delivery to the recipient, that email is needed too', async () => {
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

describe('code typed by Marco', () => {
  it('uppercase, without spaces, with or without prefix and hyphens', () => {
    expect(normalizeVoucherCode(' mr-abcd-efgh ')).toBe('MR-ABCD-EFGH');
    expect(normalizeVoucherCode('abcdefgh')).toBe('MR-ABCD-EFGH');
    expect(normalizeVoucherCode('ABCD EFGH')).toBe('MR-ABCD-EFGH');
    expect(normalizeVoucherCode('xyz')).toBe('XYZ');
  });
});
