import { createHash } from 'node:crypto';

/**
 * Limits counted in Netlify Blobs, per IP address and in total. Server only.
 * - Bank transfer / TWINT orders per day: the only path that sends emails (to the buyer and to
 *   Marco) before a payment. The anti-bot trap is in `gift-card-antibot.ts`.
 * - Wrong passwords per hour on Marco's management page: against rapid-fire attempts.
 */

/** Bank transfer / TWINT orders per day from the same IP address. */
export const MAX_ORDERS_PER_IP_PER_DAY = 3;
/** Bank transfer / TWINT orders per day in total: a cap on the emails Marco can receive. */
export const MAX_ORDERS_PER_DAY = 30;

/** Persistent counters (Netlify Blobs in production, memory in development and tests). */
export interface CounterStore {
  get(key: string): Promise<number>;
  set(key: string, value: number): Promise<void>;
}

export type LimitResult = 'ok' | 'ip-limit' | 'daily-limit';

/** Calendar day (UTC) of the order, e.g. `2026-12-20`. */
const day = (now: Date) => now.toISOString().slice(0, 10);

/** Hash of the IP: the plain address is not kept in the counters. */
export const ipKey = (ip: string, salt: string) => createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32);

/**
 * Checks the limits and, if the order can go through, counts it. Without an IP (missing headers)
 * only the total limit applies. The counters are not atomic: two orders at the same instant can
 * exceed the limit by one, which is fine for this use.
 */
export async function checkAndCountOrder(
  store: CounterStore,
  ipHash: string | null,
  now: Date,
): Promise<LimitResult> {
  const totalKey = `${day(now)}/all`;
  const perIpKey = ipHash ? `${day(now)}/ip/${ipHash}` : null;

  const [total, perIp] = await Promise.all([store.get(totalKey), perIpKey ? store.get(perIpKey) : 0]);
  if (perIp >= MAX_ORDERS_PER_IP_PER_DAY) return 'ip-limit';
  if (total >= MAX_ORDERS_PER_DAY) return 'daily-limit';

  await Promise.all([store.set(totalKey, total + 1), perIpKey ? store.set(perIpKey, perIp + 1) : null]);
  return 'ok';
}

/** Wrong passwords per hour from the same IP address, before blocking. */
export const MAX_FAILED_LOGINS_PER_IP_PER_HOUR = 5;
/**
 * Wrong passwords per hour in total: also stops attempts from many addresses. Whoever already has
 * the cookie stays logged in; in the worst case Marco waits for the next hour to log in from a new
 * device.
 */
export const MAX_FAILED_LOGINS_PER_HOUR = 50;

/** Hour (UTC) of the attempt, e.g. `2026-12-20T10`. */
const hour = (now: Date) => now.toISOString().slice(0, 13);

function loginKeys(ipHash: string | null, now: Date) {
  return { total: `login/${hour(now)}/all`, perIp: ipHash ? `login/${hour(now)}/ip/${ipHash}` : null };
}

/**
 * True if there have already been too many wrong passwords this hour from this address (or in
 * total).
 */
export async function isLoginBlocked(store: CounterStore, ipHash: string | null, now: Date): Promise<boolean> {
  const { total, perIp } = loginKeys(ipHash, now);
  const [all, fromIp] = await Promise.all([store.get(total), perIp ? store.get(perIp) : 0]);
  return fromIp >= MAX_FAILED_LOGINS_PER_IP_PER_HOUR || all >= MAX_FAILED_LOGINS_PER_HOUR;
}

/** Counts a wrong password. */
export async function countFailedLogin(store: CounterStore, ipHash: string | null, now: Date): Promise<void> {
  const { total, perIp } = loginKeys(ipHash, now);
  const [all, fromIp] = await Promise.all([store.get(total), perIp ? store.get(perIp) : 0]);
  await Promise.all([store.set(total, all + 1), perIp ? store.set(perIp, fromIp + 1) : null]);
}

/** In-memory counters: in development (outside Netlify) and in tests. */
export function memoryStore(): CounterStore {
  const values = new Map<string, number>();
  return {
    get: async (key) => values.get(key) ?? 0,
    set: async (key, value) => void values.set(key, value),
  };
}

/** Per-process counters, used in development (outside Netlify Blobs there is no store). */
const devStore = memoryStore();

/** Counters on Netlify Blobs ("gift-card-orders" store). */
async function blobsStore(): Promise<CounterStore> {
  const { getStore } = await import('@netlify/blobs');
  const store = getStore({ name: 'gift-card-orders', consistency: 'strong' });
  return {
    get: async (key) => Number((await store.get(key)) ?? 0) || 0,
    set: async (key, value) => void (await store.set(key, String(value))),
  };
}

/**
 * Runs `run` on the Netlify Blobs counters; in development, without Blobs, on the in-memory ones.
 */
async function withCounters<T>(run: (store: CounterStore) => Promise<T>, onError: (error: unknown) => T): Promise<T> {
  try {
    return await run(await blobsStore());
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') return run(devStore);
    return onError(error);
  }
}

/**
 * Applies the limits to a new bank transfer / TWINT order. In development, without Netlify Blobs,
 * it counts in memory. In production, if Blobs does not respond, the order goes through anyway
 * (better one order too many than a blocked purchase) and the error goes to the logs.
 */
export function limitOrder(ipHash: string | null, now: Date): Promise<LimitResult> {
  return withCounters(
    (store) => checkAndCountOrder(store, ipHash, now),
    (error) => {
      console.error('[gift card] Netlify Blobs unavailable: order limit not applied.', error);
      return 'ok' as const;
    },
  );
}

/**
 * True if login is blocked because of too many wrong passwords. If Blobs does not respond, login
 * stays blocked: without Blobs the management page could not read the gift cards anyway.
 */
export function loginBlocked(ipHash: string | null, now: Date): Promise<boolean> {
  return withCounters(
    (store) => isLoginBlocked(store, ipHash, now),
    (error) => {
      console.error('[gift card] Netlify Blobs unavailable: login for Marco suspended.', error);
      return true;
    },
  );
}

/** Records a wrong password (Blobs errors only go to the logs). */
export function recordFailedLogin(ipHash: string | null, now: Date): Promise<void> {
  return withCounters(
    (store) => countFailedLogin(store, ipHash, now),
    (error) => console.error('[gift card] login attempt not counted.', error),
  );
}
