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
 * Marco's login to the management page: with the right password it saves an (httpOnly) cookie
 * derived from the password. After too many wrong passwords, login is blocked for an hour
 * (`gift-card-limits.ts`). Setting a cookie in an action makes the current page render again.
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

/** Logs out of this device: the password is needed again next time. */
export async function adminLogout(): Promise<void> {
  (await cookies()).delete(ADMIN_COOKIE);
}

/**
 * True if the request comes from Marco (valid cookie). Actions can be reached with direct POST
 * requests.
 */
async function isAdmin(): Promise<boolean> {
  const secret = orderSecret();
  return Boolean(secret && isAdminCookie((await cookies()).get(ADMIN_COOKIE)?.value, secret));
}

export interface VoucherActionState {
  status: 'idle' | 'done' | 'unchanged' | 'denied' | 'missing' | 'error';
  /** Addresses the gift card was sent to (payment confirmation). */
  sentTo?: string[];
}

const codeFrom = (formData: FormData) => normalizeVoucherCode(String(formData.get('codice') ?? ''));

/**
 * Marco received the bank transfer / TWINT payment: marks the gift card as paid, generates the PDF
 * and sends it as after a Stripe payment (to the buyer, to the recipient if requested, and a copy
 * to Marco). Each email is sent only once: pressing again, or reopening the link, does not repeat
 * it. If a send fails, pressing again resumes from the missing emails.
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
    console.error(`[gift card] sending confirmed gift card ${code} failed`, error);
    refresh();
    return { status: 'error' };
  }
}

/** Dinner done: the gift card is marked as used and is no longer valid. */
export async function redeemGiftCard(_prev: VoucherActionState, formData: FormData): Promise<VoucherActionState> {
  if (!(await isAdmin())) return { status: 'denied' };
  return changeStatus(codeFrom(formData), (store, code) => redeemVoucher(store, code, new Date()));
}

/** Undoes a "used" mark set by mistake. */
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
    console.error(`[gift card] changing the status of gift card ${code} failed`, error);
    return { status: 'error' };
  }
}
