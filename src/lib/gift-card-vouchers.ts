import type { OutgoingEmail } from './gift-card-email';
import { generateVoucherCode, voucherExpiry, type GiftCardOrder } from './gift-cards';
import { namedJsonStore, type JsonStore } from './json-store';

/**
 * Elenco delle gift card emesse, condiviso da pagamenti con carta (Stripe) e con bonifico / TWINT:
 * un record per codice con ordine, stato ed e-mail già inviate. È la fonte di verità per Marco
 * (pagina di gestione) e garantisce che ogni e-mail parta una volta sola. Solo lato server.
 */

/** `pending`: ordine con bonifico / TWINT in attesa di pagamento. `redeemed`: cena già prenotata e usata. */
export type VoucherStatus = 'pending' | 'paid' | 'redeemed';

export type VoucherSource = 'stripe' | 'transfer';

/** Destinatari delle e-mail della gift card, nell'ordine di invio. */
export const VOUCHER_EMAILS = ['recipient', 'buyer', 'chef'] as const;
export type VoucherEmail = (typeof VOUCHER_EMAILS)[number];

export interface VoucherRecord {
  code: string;
  order: GiftCardOrder;
  source: VoucherSource;
  status: VoucherStatus;
  /** Momento dell'ordine (ISO). */
  createdAt: string;
  /** Scadenza della gift card (ISO). */
  expires: string;
  paidAt?: string;
  redeemedAt?: string;
  /** Riferimento del pagamento: id della Checkout Session di Stripe. */
  paymentRef?: string;
  /**
   * Stato degli invii: data ISO dell'invio riuscito, oppure `sending:<ISO>` mentre un invio è in
   * corso (prenotato da una richiesta, così un'altra contemporanea non lo ripete).
   */
  emails: Partial<Record<VoucherEmail, string>>;
}

/** Nome dell'archivio su Netlify Blobs (e della cartella in sviluppo). */
const STORE_NAME = 'gift-cards';

export const voucherStore = () => namedJsonStore(STORE_NAME);

const voucherKey = (code: string) => `voucher/${code}`;
const stripeKey = (sessionId: string) => `stripe/${sessionId}`;

/** Codice come lo digita Marco: maiuscolo, senza spazi, con il prefisso `MR-` anche se omesso. */
export function normalizeVoucherCode(input: string): string {
  const compact = input.toUpperCase().replaceAll(/\s+/g, '');
  const bare = compact.startsWith('MR-') ? compact.slice(3) : compact;
  const chars = bare.replaceAll('-', '');
  return chars.length === 8 ? `MR-${chars.slice(0, 4)}-${chars.slice(4)}` : compact;
}

export async function getVoucher(store: JsonStore, code: string): Promise<VoucherRecord | null> {
  return (await store.get<VoucherRecord>(voucherKey(code)))?.value ?? null;
}

/** Tutte le gift card, dalle più recenti (per la pagina di gestione: sono poche decine l'anno). */
export async function listVouchers(store: JsonStore): Promise<VoucherRecord[]> {
  const keys = await store.list('voucher/');
  const records = await Promise.all(keys.map(async (key) => (await store.get<VoucherRecord>(key))?.value ?? null));
  return records
    .filter((record): record is VoucherRecord => record !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Tentativi di una modifica quando un'altra richiesta scrive lo stesso record nello stesso istante. */
const MAX_ATTEMPTS = 5;

/**
 * Applica `change` al record letto da ultimo, ripetendo se nel frattempo è cambiato. `change`
 * restituisce il record modificato, oppure `null` se non c'è nulla da fare (`changed: false`).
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
  throw new Error(`Gift card ${code}: troppe modifiche contemporanee.`);
}

/** Salva un nuovo record con un codice libero (in caso di doppione, molto raro, ne genera un altro). */
async function createWithFreshCode(
  store: JsonStore,
  build: (code: string) => VoucherRecord,
  random?: (max: number) => number,
): Promise<VoucherRecord> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const record = build(generateVoucherCode(random));
    if (await store.create(voucherKey(record.code), record)) return record;
  }
  throw new Error('Impossibile generare un codice gift card libero.');
}

/** Ordine con bonifico / TWINT: gift card registrata in attesa del pagamento. */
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

/** Ordine annullato prima di partire (es. e-mail con i dati di pagamento non inviate). */
export async function deleteVoucher(store: JsonStore, code: string): Promise<void> {
  await store.delete(voucherKey(code));
}

/**
 * Gift card di una Checkout Session pagata: la crea alla prima consegna e la ritrova ai tentativi
 * successivi di Stripe. Prima si scrive (una volta sola) il collegamento sessione → codice: se due
 * eventi arrivano insieme vince il primo e l'altro usa lo stesso codice; un tentativo interrotto a
 * metà riprende dallo stesso codice, senza lasciare gift card orfane.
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
    if (!code) throw new Error(`Gift card della sessione ${sessionId}: collegamento non leggibile.`);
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
  throw new Error(`Gift card ${code}: codice già usato da un altro ordine.`);
}

/** Oltre questo tempo un invio «in corso» si considera interrotto e si può ripetere. */
export const SENDING_TIMEOUT_MS = 10 * 60 * 1000;

const SENDING = 'sending:';

/** Vero se l'e-mail è già partita o un invio è in corso da poco. */
function emailTaken(state: string | undefined, now: Date): boolean {
  if (!state) return false;
  if (!state.startsWith(SENDING)) return true;
  return now.getTime() - new Date(state.slice(SENDING.length)).getTime() < SENDING_TIMEOUT_MS;
}

/** Vero se tutte le e-mail previste per la gift card sono già partite. */
export function allEmailsSent(record: VoucherRecord): boolean {
  return VOUCHER_EMAILS.every(
    (kind) =>
      (kind === 'recipient' && record.order.deliverTo !== 'recipient') ||
      Boolean(record.emails[kind] && !record.emails[kind]?.startsWith(SENDING)),
  );
}

/**
 * Invia le e-mail della gift card non ancora partite, ognuna una volta sola: prima la «prenota» nel
 * record (scrittura condizionale), poi la invia e la segna come inviata. Se l'invio fallisce la
 * prenotazione viene tolta e l'errore risale, così un nuovo tentativo riparte da quella e-mail.
 * Restituisce gli indirizzi a cui l'e-mail è partita in questa chiamata.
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

/** Pagamento con bonifico / TWINT ricevuto: `pending` → `paid`. Già pagata: nessun cambiamento. */
export function markVoucherPaid(store: JsonStore, code: string, now: Date) {
  return updateVoucher(store, code, (record) =>
    record.status === 'pending' ? { ...record, status: 'paid', paidAt: now.toISOString() } : null,
  );
}

/** Cena fatta: `paid` → `redeemed`. Solo per gift card pagate. */
export function redeemVoucher(store: JsonStore, code: string, now: Date) {
  return updateVoucher(store, code, (record) =>
    record.status === 'paid' ? { ...record, status: 'redeemed', redeemedAt: now.toISOString() } : null,
  );
}

/** Annulla un «usata» segnato per errore: `redeemed` → `paid`. */
export function unredeemVoucher(store: JsonStore, code: string) {
  return updateVoucher(store, code, (record) => {
    if (record.status !== 'redeemed') return null;
    const next: VoucherRecord = { ...record, status: 'paid' };
    delete next.redeemedAt;
    return next;
  });
}

export const isVoucherExpired = (record: VoucherRecord, now: Date) => new Date(record.expires).getTime() < now.getTime();
