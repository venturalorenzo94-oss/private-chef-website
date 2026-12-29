import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Marco's access to the gift card management page: a password (`GIFT_CARD_ADMIN_PASSWORD`) entered
 * once per device and remembered with a cookie signed with `GIFT_CARD_SECRET`. Server only.
 */

/** Page (for Marco only, in Italian) to look up, confirm and mark gift cards as used. */
export const ADMIN_PAGE = '/it/gestione-gift-card';

/** URL parameter with the gift card code. */
export const CODE_PARAM = 'codice';

/** Path of the management page opened on a gift card. */
export const adminPagePath = (code?: string) =>
  code ? `${ADMIN_PAGE}?${CODE_PARAM}=${encodeURIComponent(code)}` : ADMIN_PAGE;

/** PDF download of a gift card (same access check as the page). */
export const pdfPath = (code: string) => `/api/gift-card/pdf?${CODE_PARAM}=${encodeURIComponent(code)}`;

/** Minimum length of the secret: below it, the cookie signature would be easy to guess. */
const MIN_SECRET_LENGTH = 32;

/**
 * Secret for the signatures, or `null` if missing or too short (management and manual orders
 * unavailable).
 */
export function orderSecret(): string | null {
  const secret = process.env.GIFT_CARD_SECRET ?? '';
  return secret.length >= MIN_SECRET_LENGTH ? secret : null;
}

const sign = (payload: string, secret: string) => createHmac('sha256', secret).update(payload).digest('base64url');

/** Name of the cookie that remembers, on a device, that Marco entered the password. */
export const ADMIN_COOKIE = 'gift_card_admin';

/** Lifetime of Marco's cookie: 90 days, then the password must be entered again. */
export const ADMIN_COOKIE_MAX_AGE = 60 * 60 * 24 * 90;

/**
 * Value of Marco's cookie: derived from the password and the secret, so the cookie does not contain
 * the password, and changing it (or the secret) logs out all devices.
 */
export function adminCookieValue(password: string, secret: string): string {
  return sign(`admin:${password}`, secret);
}

/** True if the cookie matches the configured password (`GIFT_CARD_ADMIN_PASSWORD`). */
export function isAdminCookie(value: string | undefined, secret: string): boolean {
  const password = process.env.GIFT_CARD_ADMIN_PASSWORD;
  if (!password || !value) return false;
  const expected = Buffer.from(adminCookieValue(password, secret));
  const given = Buffer.from(value);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** True if the entered password is the configured one (constant-time comparison). */
export function isAdminPassword(input: string): boolean {
  const password = process.env.GIFT_CARD_ADMIN_PASSWORD;
  if (!password) return false;
  const a = Buffer.from(createHmac('sha256', 'pw').update(input).digest());
  const b = Buffer.from(createHmac('sha256', 'pw').update(password).digest());
  return timingSafeEqual(a, b);
}
