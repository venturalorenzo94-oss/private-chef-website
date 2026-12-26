'use server';

import { refresh } from 'next/cache';
import { cookies } from 'next/headers';
import { clientIpHash } from '@/lib/client-ip';
import {
  ADMIN_COOKIE,
  ADMIN_COOKIE_MAX_AGE,
  adminCookieValue,
  isAdminCookie,
  isAdminPassword,
  orderSecret,
} from '@/lib/gift-card-admin-auth';
import { sendEmail } from '@/lib/gift-card-email';
import { buildGiftCardEmails } from '@/lib/gift-card-fulfillment';
import { loginBlocked, recordFailedLogin } from '@/lib/gift-card-limits';
import { loadGiftCardLogo } from '@/lib/gift-card-logo';
import {
  allEmailsSent,
  getVoucher,
  markVoucherPaid,
  normalizeVoucherCode,
  redeemVoucher,
  sendVoucherEmailsOnce,
  unredeemVoucher,
  voucherStore,
} from '@/lib/gift-card-vouchers';

export interface AdminLoginState {
  status: 'idle' | 'wrong' | 'blocked' | 'unavailable';
}

/**
 * Accesso di Marco alla pagina di gestione: con la password giusta salva un cookie (httpOnly)
 * derivato dalla password. Dopo troppe password sbagliate l'accesso si blocca per un'ora
 * (`gift-card-limits.ts`). Impostare un cookie in un'azione fa rigenerare la pagina corrente.
 */
export async function adminLogin(_prev: AdminLoginState, formData: FormData): Promise<AdminLoginState> {
  const secret = orderSecret();
  const password = process.env.GIFT_CARD_ADMIN_PASSWORD;
  if (!secret || !password) return { status: 'unavailable' };

  const now = new Date();
  const ip = await clientIpHash(secret);
  if (await loginBlocked(ip, now)) return { status: 'blocked' };
  if (!isAdminPassword(String(formData.get('password') ?? ''))) {
    await recordFailedLogin(ip, now);
    return { status: 'wrong' };
  }

  (await cookies()).set(ADMIN_COOKIE, adminCookieValue(password, secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: ADMIN_COOKIE_MAX_AGE,
  });
  return { status: 'idle' };
}

/** Esce da questo dispositivo: la prossima volta serve di nuovo la password. */
export async function adminLogout(): Promise<void> {
  (await cookies()).delete(ADMIN_COOKIE);
}

/** Vero se la richiesta arriva da Marco (cookie valido). Le azioni sono raggiungibili con POST diretti. */
async function isAdmin(): Promise<boolean> {
  const secret = orderSecret();
  return Boolean(secret && isAdminCookie((await cookies()).get(ADMIN_COOKIE)?.value, secret));
}

export interface VoucherActionState {
  status: 'idle' | 'done' | 'unchanged' | 'denied' | 'missing' | 'error';
  /** Indirizzi a cui è partita la gift card (conferma del pagamento). */
  sentTo?: string[];
}

const codeFrom = (formData: FormData) => normalizeVoucherCode(String(formData.get('codice') ?? ''));

/**
 * Marco ha ricevuto il bonifico / TWINT: segna la gift card come pagata, genera il PDF e la invia
 * come dopo un pagamento con Stripe (a chi compra, a chi riceve se richiesto, e una copia a Marco).
 * Ogni e-mail parte una volta sola: premere di nuovo, o riaprire il link, non la ripete. Se un
 * invio fallisce, premere di nuovo riprende dalle e-mail mancanti.
 */
export async function confirmGiftCardPayment(_prev: VoucherActionState, formData: FormData): Promise<VoucherActionState> {
  if (!(await isAdmin())) return { status: 'denied' };
  const code = codeFrom(formData);
  try {
    const store = await voucherStore();
    const now = new Date();
    const paid = await markVoucherPaid(store, code, now);
    if (!paid) return { status: 'missing' };
    const { record } = paid;
    if (record.status === 'pending' || allEmailsSent(record)) return { status: 'unchanged' };

    const emails = await buildGiftCardEmails(
      record.order,
      record.code,
      new Date(record.expires),
      {
        amount: record.order.amount,
        currency: record.order.currency,
        reference:
          record.source === 'stripe'
            ? `Pagamento Stripe: ${record.paymentRef ?? '-'}`
            : 'Pagamento con bonifico / TWINT confermato da Marco.',
      },
      await loadGiftCardLogo(),
    );
    const sentTo = await sendVoucherEmailsOnce(store, code, emails, sendEmail, () => new Date());
    refresh();
    return sentTo.length > 0 ? { status: 'done', sentTo } : { status: 'unchanged' };
  } catch (error) {
    console.error(`[gift card] invio della gift card ${code} confermata non riuscito`, error);
    refresh();
    return { status: 'error' };
  }
}

/** Cena fatta: la gift card risulta usata e non vale più. */
export async function redeemGiftCard(_prev: VoucherActionState, formData: FormData): Promise<VoucherActionState> {
  if (!(await isAdmin())) return { status: 'denied' };
  return changeStatus(codeFrom(formData), (store, code) => redeemVoucher(store, code, new Date()));
}

/** Annulla un «usata» segnato per errore. */
export async function unredeemGiftCard(_prev: VoucherActionState, formData: FormData): Promise<VoucherActionState> {
  if (!(await isAdmin())) return { status: 'denied' };
  return changeStatus(codeFrom(formData), unredeemVoucher);
}

async function changeStatus(
  code: string,
  change: (
    store: Awaited<ReturnType<typeof voucherStore>>,
    code: string,
  ) => Promise<{ changed: boolean } | null>,
): Promise<VoucherActionState> {
  try {
    const store = await voucherStore();
    if (!(await getVoucher(store, code))) return { status: 'missing' };
    const result = await change(store, code);
    refresh();
    return { status: result?.changed ? 'done' : 'unchanged' };
  } catch (error) {
    console.error(`[gift card] cambio di stato della gift card ${code} non riuscito`, error);
    return { status: 'error' };
  }
}
