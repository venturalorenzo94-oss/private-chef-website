import type { OutgoingEmail } from './gift-card-email';
import { generateVoucherCode, voucherExpiry, type GiftCardOrder } from './gift-cards';
import { namedJsonStore, type JsonStore } from './json-store';

/**
 * List of issued gift cards, shared by card (Stripe) and bank transfer / TWINT payments: one record
 * per code with order, status and emails already sent. It is the source of truth for Marco
 * (management page) and guarantees that each email is sent only once. Server only.
 */

/**
 * `pending`: bank transfer / TWINT order awaiting payment. `redeemed`: dinner already booked and
 * used.
 */
export type VoucherStatus = 'pending' | 'paid' | 'redeemed';

export type VoucherSource = 'stripe' | 'transfer';

/** Recipients of the gift card emails, in sending order. */
export const VOUCHER_EMAILS = ['recipient', 'buyer', 'chef'] as const;
export type VoucherEmail = (typeof VOUCHER_EMAILS)[number];

export interface VoucherRecord {
  code: string;
  order: GiftCardOrder;
  source: VoucherSource;
  status: VoucherStatus;
  /** Time of the order (ISO). */
  createdAt: string;
  /** Gift card expiry (ISO). */
  expires: string;
  paidAt?: string;
  redeemedAt?: string;
  /** Payment reference: id of the Stripe Checkout Session. */
  paymentRef?: string;
  /**
   * Sending state: ISO date of the successful send, or `sending:<ISO>` while a send is in progress
   * (claimed by a request, so that a simultaneous one does not repeat it).
   */
  emails: Partial<Record<VoucherEmail, string>>;
}

/** Name of the store on Netlify Blobs (and of the folder in development). */
const STORE_NAME = 'gift-cards';

export const voucherStore = () => namedJsonStore(STORE_NAME);

const voucherKey = (code: string) => `voucher/${code}`;
const stripeKey = (sessionId: string) => `stripe/${sessionId}`;

/** Code as typed by Marco: uppercase, without spaces, with the `MR-` prefix even if omitted. */
export function normalizeVoucherCode(input: string): string {
  const compact = input.toUpperCase().replaceAll(/\s+/g, '');
  const bare = compact.startsWith('MR-') ? compact.slice(3) : compact;
  const chars = bare.replaceAll('-', '');
  return chars.length === 8 ? `MR-${chars.slice(0, 4)}-${chars.slice(4)}` : compact;
}

export async function getVoucher(store: JsonStore, code: string): Promise<VoucherRecord | null> {
  return (await store.get<VoucherRecord>(voucherKey(code)))?.value ?? null;
}

/** All gift cards, newest first (for the management page: a few dozen a year). */
export async function listVouchers(store: JsonStore): Promise<VoucherRecord[]> {
  const keys = await store.list('voucher/');
  const records = await Promise.all(keys.map(async (key) => (await store.get<VoucherRecord>(key))?.value ?? null));
  return records
    .filter((record): record is VoucherRecord => record !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Attempts at a change when another request writes the same record at the same instant. */
const MAX_ATTEMPTS = 5;

/**
 * Applies `change` to the latest record read, retrying if it changed in the meantime. `change`
 * returns the modified record, or `null` if there is nothing to do (`changed: false`).
 */
export async function updateVoucher(
  store: JsonStore,
  code: string,
  change: (record: VoucherRecord) => VoucherRecord | null,
): Promise<{ record: VoucherRecord; changed: boolean } | null> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const current = await store.get<VoucherRecord>(voucherKey(code));
    if (!current) return null;
    const next = change(current.value);
    if (!next) return { record: current.value, changed: false };
    if (await store.replace(voucherKey(code), next, current.etag)) return { record: next, changed: true };
  }
  throw new Error(`Gift card ${code}: too many simultaneous changes.`);
}

/**
 * Saves a new record with a free code (in the very rare case of a duplicate, generates another).
 */
async function createWithFreshCode(
  store: JsonStore,
  build: (code: string) => VoucherRecord,
  random?: (max: number) => number,
): Promise<VoucherRecord> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const record = build(generateVoucherCode(random));
    if (await store.create(voucherKey(record.code), record)) return record;
  }
  throw new Error('Could not generate a free gift card code.');
}

/** Bank transfer / TWINT order: gift card recorded as awaiting payment. */
export function createPendingVoucher(
  store: JsonStore,
  order: GiftCardOrder,
  now: Date,
  random?: (max: number) => number,
): Promise<VoucherRecord> {
  return createWithFreshCode(
    store,
    (code) => ({
      code,
      order,
      source: 'transfer',
      status: 'pending',
      createdAt: now.toISOString(),
      expires: voucherExpiry(now).toISOString(),
      emails: {},
    }),
    random,
  );
}

/** Order canceled before it starts (e.g. payment details email not sent). */
export async function deleteVoucher(store: JsonStore, code: string): Promise<void> {
  await store.delete(voucherKey(code));
}

/**
 * Gift card of a paid Checkout Session: created on the first delivery and found again on later
 * Stripe attempts. The session → code link is written first (only once): if two events arrive
 * together the first one wins and the other uses the same code; an attempt interrupted halfway
 * resumes with the same code, leaving no orphan gift cards.
 */
export async function voucherForStripeSession(
  store: JsonStore,
  sessionId: string,
  order: GiftCardOrder,
  now: Date,
  random?: (max: number) => number,
): Promise<VoucherRecord> {
  let code = (await store.get<{ code: string }>(stripeKey(sessionId)))?.value.code;
  if (!code) {
    let candidate = generateVoucherCode(random);
    for (let attempt = 1; (await getVoucher(store, candidate)) && attempt < MAX_ATTEMPTS; attempt++) {
      candidate = generateVoucherCode(random);
    }
    code = (await store.create(stripeKey(sessionId), { code: candidate }))
      ? candidate
      : (await store.get<{ code: string }>(stripeKey(sessionId)))?.value.code;
    if (!code) throw new Error(`Gift card for session ${sessionId}: link not readable.`);
  }

  const record: VoucherRecord = {
    code,
    order,
    source: 'stripe',
    status: 'paid',
    createdAt: now.toISOString(),
    paidAt: now.toISOString(),
    expires: voucherExpiry(now).toISOString(),
    paymentRef: sessionId,
    emails: {},
  };
  if (await store.create(voucherKey(code), record)) return record;
  const existing = await getVoucher(store, code);
  if (existing?.paymentRef === sessionId) return existing;
  throw new Error(`Gift card ${code}: code already used by another order.`);
}

/** Beyond this time a send "in progress" is considered interrupted and can be repeated. */
export const SENDING_TIMEOUT_MS = 10 * 60 * 1000;

const SENDING = 'sending:';

/** True if the email has already been sent or a send started recently. */
function emailTaken(state: string | undefined, now: Date): boolean {
  if (!state) return false;
  if (!state.startsWith(SENDING)) return true;
  return now.getTime() - new Date(state.slice(SENDING.length)).getTime() < SENDING_TIMEOUT_MS;
}

/** True if all the emails expected for the gift card have already been sent. */
export function allEmailsSent(record: VoucherRecord): boolean {
  return VOUCHER_EMAILS.every(
    (kind) =>
      (kind === 'recipient' && record.order.deliverTo !== 'recipient') ||
      Boolean(record.emails[kind] && !record.emails[kind]?.startsWith(SENDING)),
  );
}

/**
 * Sends the gift card emails not yet sent, each only once: first it "claims" the email in the
 * record (conditional write), then sends it and marks it as sent. If the send fails the claim is
 * removed and the error propagates, so a new attempt restarts from that email. Returns the
 * addresses the email was sent to in this call.
 */
export async function sendVoucherEmailsOnce(
  store: JsonStore,
  code: string,
  emails: Partial<Record<VoucherEmail, OutgoingEmail | null>>,
  send: (email: OutgoingEmail) => Promise<void>,
  now: () => Date,
): Promise<string[]> {
  const sentTo: string[] = [];
  for (const kind of VOUCHER_EMAILS) {
    const email = emails[kind];
    if (!email) continue;

    const claim = await updateVoucher(store, code, (record) =>
      emailTaken(record.emails[kind], now())
        ? null
        : { ...record, emails: { ...record.emails, [kind]: `${SENDING}${now().toISOString()}` } },
    );
    if (!claim?.changed) continue;

    try {
      await send(email);
    } catch (error) {
      await updateVoucher(store, code, (record) => {
        const rest = { ...record.emails };
        delete rest[kind];
        return { ...record, emails: rest };
      });
      throw error;
    }
    await updateVoucher(store, code, (record) => ({
      ...record,
      emails: { ...record.emails, [kind]: now().toISOString() },
    }));
    sentTo.push(email.to);
  }
  return sentTo;
}

/** Bank transfer / TWINT payment received: `pending` → `paid`. Already paid: no change. */
export function markVoucherPaid(store: JsonStore, code: string, now: Date) {
  return updateVoucher(store, code, (record) =>
    record.status === 'pending' ? { ...record, status: 'paid', paidAt: now.toISOString() } : null,
  );
}

/** Dinner done: `paid` → `redeemed`. Only for paid gift cards. */
export function redeemVoucher(store: JsonStore, code: string, now: Date) {
  return updateVoucher(store, code, (record) =>
    record.status === 'paid' ? { ...record, status: 'redeemed', redeemedAt: now.toISOString() } : null,
  );
}

/** Undoes a "used" mark set by mistake: `redeemed` → `paid`. */
export function unredeemVoucher(store: JsonStore, code: string) {
  return updateVoucher(store, code, (record) => {
    if (record.status !== 'redeemed') return null;
    const next: VoucherRecord = { ...record, status: 'paid' };
    delete next.redeemedAt;
    return next;
  });
}

export const isVoucherExpired = (record: VoucherRecord, now: Date) => new Date(record.expires).getTime() < now.getTime();
