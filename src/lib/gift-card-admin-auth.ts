import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Accesso di Marco alla pagina di gestione delle gift card: password (`GIFT_CARD_ADMIN_PASSWORD`)
 * inserita una volta per dispositivo e ricordata con un cookie firmato con `GIFT_CARD_SECRET`.
 * Solo lato server.
 */

/** Pagina (solo per Marco, in italiano) da cui si cercano, confermano e segnano come usate le gift card. */
export const ADMIN_PAGE = '/it/gestione-gift-card';

/** Parametro dell'URL con il codice della gift card. */
export const CODE_PARAM = 'codice';

/** Percorso della pagina di gestione aperta su una gift card. */
export const adminPagePath = (code?: string) =>
  code ? `${ADMIN_PAGE}?${CODE_PARAM}=${encodeURIComponent(code)}` : ADMIN_PAGE;

/** Download del PDF di una gift card (stesso controllo di accesso della pagina). */
export const pdfPath = (code: string) => `/api/gift-card/pdf?${CODE_PARAM}=${encodeURIComponent(code)}`;

/** Lunghezza minima del segreto: sotto, la firma del cookie sarebbe facile da indovinare. */
const MIN_SECRET_LENGTH = 32;

/** Segreto per le firme, o `null` se manca o è troppo corto (gestione e ordini manuali non disponibili). */
export function orderSecret(): string | null {
  const secret = process.env.GIFT_CARD_SECRET ?? '';
  return secret.length >= MIN_SECRET_LENGTH ? secret : null;
}

const sign = (payload: string, secret: string) => createHmac('sha256', secret).update(payload).digest('base64url');

/** Nome del cookie che ricorda, su un dispositivo, che Marco ha inserito la password. */
export const ADMIN_COOKIE = 'gift_card_admin';

/** Durata del cookie di Marco: 90 giorni, poi la password va reinserita. */
export const ADMIN_COOKIE_MAX_AGE = 60 * 60 * 24 * 90;

/**
 * Valore del cookie di Marco: derivato dalla password e dal segreto, così il cookie non contiene
 * la password e cambiarla (o cambiare il segreto) disconnette tutti i dispositivi.
 */
export function adminCookieValue(password: string, secret: string): string {
  return sign(`admin:${password}`, secret);
}

/** Vero se il cookie corrisponde alla password configurata (`GIFT_CARD_ADMIN_PASSWORD`). */
export function isAdminCookie(value: string | undefined, secret: string): boolean {
  const password = process.env.GIFT_CARD_ADMIN_PASSWORD;
  if (!password || !value) return false;
  const expected = Buffer.from(adminCookieValue(password, secret));
  const given = Buffer.from(value);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Vero se la password inserita è quella configurata (confronto a tempo costante). */
export function isAdminPassword(input: string): boolean {
  const password = process.env.GIFT_CARD_ADMIN_PASSWORD;
  if (!password) return false;
  const a = Buffer.from(createHmac('sha256', 'pw').update(input).digest());
  const b = Buffer.from(createHmac('sha256', 'pw').update(password).digest());
  return timingSafeEqual(a, b);
}
