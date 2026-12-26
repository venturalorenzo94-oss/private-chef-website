import { createHash } from 'node:crypto';

/**
 * Limiti contati in Netlify Blobs, per indirizzo IP e in totale. Solo lato server.
 * - Ordini con bonifico / TWINT al giorno: l'unico percorso che invia e-mail (a chi compra e a
 *   Marco) prima di un pagamento. La trappola anti-bot è in `gift-card-antibot.ts`.
 * - Password sbagliate all'ora sulla pagina di gestione di Marco: contro i tentativi a raffica.
 */

/** Ordini con bonifico / TWINT al giorno dallo stesso indirizzo IP. */
export const MAX_ORDERS_PER_IP_PER_DAY = 3;
/** Ordini con bonifico / TWINT al giorno in totale: tetto alle e-mail che possono arrivare a Marco. */
export const MAX_ORDERS_PER_DAY = 30;

/** Contatori persistenti (Netlify Blobs in produzione, memoria in sviluppo e nei test). */
export interface CounterStore {
  get(key: string): Promise<number>;
  set(key: string, value: number): Promise<void>;
}

export type LimitResult = 'ok' | 'ip-limit' | 'daily-limit';

/** Giorno di calendario (UTC) dell'ordine, es. `2026-12-20`. */
const day = (now: Date) => now.toISOString().slice(0, 10);

/** Impronta dell'IP: nei contatori non resta l'indirizzo in chiaro. */
export const ipKey = (ip: string, salt: string) => createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32);

/**
 * Controlla i limiti e, se l'ordine può passare, lo conta. Senza IP (intestazioni mancanti) vale
 * solo il limite totale. I contatori non sono atomici: due ordini nello stesso istante possono
 * superare il limite di uno, che per questo uso va bene.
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

/** Password sbagliate all'ora dallo stesso indirizzo IP, prima del blocco. */
export const MAX_FAILED_LOGINS_PER_IP_PER_HOUR = 5;
/**
 * Password sbagliate all'ora in totale: ferma anche i tentativi da molti indirizzi. Chi ha già il
 * cookie resta dentro; nel caso peggiore Marco aspetta l'ora successiva per entrare da un nuovo dispositivo.
 */
export const MAX_FAILED_LOGINS_PER_HOUR = 50;

/** Ora (UTC) del tentativo, es. `2026-12-20T10`. */
const hour = (now: Date) => now.toISOString().slice(0, 13);

function loginKeys(ipHash: string | null, now: Date) {
  return { total: `login/${hour(now)}/all`, perIp: ipHash ? `login/${hour(now)}/ip/${ipHash}` : null };
}

/** Vero se da questo indirizzo (o in totale) ci sono già troppe password sbagliate in quest'ora. */
export async function isLoginBlocked(store: CounterStore, ipHash: string | null, now: Date): Promise<boolean> {
  const { total, perIp } = loginKeys(ipHash, now);
  const [all, fromIp] = await Promise.all([store.get(total), perIp ? store.get(perIp) : 0]);
  return fromIp >= MAX_FAILED_LOGINS_PER_IP_PER_HOUR || all >= MAX_FAILED_LOGINS_PER_HOUR;
}

/** Conta una password sbagliata. */
export async function countFailedLogin(store: CounterStore, ipHash: string | null, now: Date): Promise<void> {
  const { total, perIp } = loginKeys(ipHash, now);
  const [all, fromIp] = await Promise.all([store.get(total), perIp ? store.get(perIp) : 0]);
  await Promise.all([store.set(total, all + 1), perIp ? store.set(perIp, fromIp + 1) : null]);
}

/** Contatori in memoria: in sviluppo (fuori da Netlify) e nei test. */
export function memoryStore(): CounterStore {
  const values = new Map<string, number>();
  return {
    get: async (key) => values.get(key) ?? 0,
    set: async (key, value) => void values.set(key, value),
  };
}

/** Contatori del processo, usati in sviluppo (fuori da Netlify Blobs non c'è un archivio). */
const devStore = memoryStore();

/** Contatori su Netlify Blobs (store «gift-card-orders»). */
async function blobsStore(): Promise<CounterStore> {
  const { getStore } = await import('@netlify/blobs');
  const store = getStore({ name: 'gift-card-orders', consistency: 'strong' });
  return {
    get: async (key) => Number((await store.get(key)) ?? 0) || 0,
    set: async (key, value) => void (await store.set(key, String(value))),
  };
}

/** Esegue `run` sui contatori di Netlify Blobs; in sviluppo, senza Blobs, su quelli in memoria. */
async function withCounters<T>(run: (store: CounterStore) => Promise<T>, onError: (error: unknown) => T): Promise<T> {
  try {
    return await run(await blobsStore());
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') return run(devStore);
    return onError(error);
  }
}

/**
 * Applica i limiti a un nuovo ordine con bonifico / TWINT. In sviluppo, senza Netlify Blobs, conta
 * in memoria. In produzione, se Blobs non risponde, l'ordine passa comunque (meglio un ordine in più
 * che un acquisto bloccato) e l'errore finisce nei log.
 */
export function limitOrder(ipHash: string | null, now: Date): Promise<LimitResult> {
  return withCounters(
    (store) => checkAndCountOrder(store, ipHash, now),
    (error) => {
      console.error('[gift card] Netlify Blobs non disponibile: limite degli ordini non applicato.', error);
      return 'ok' as const;
    },
  );
}

/**
 * Vero se l'accesso è bloccato per troppe password sbagliate. Se Blobs non risponde l'accesso
 * resta bloccato: senza Blobs la pagina di gestione non potrebbe comunque leggere le gift card.
 */
export function loginBlocked(ipHash: string | null, now: Date): Promise<boolean> {
  return withCounters(
    (store) => isLoginBlocked(store, ipHash, now),
    (error) => {
      console.error('[gift card] Netlify Blobs non disponibile: accesso di Marco sospeso.', error);
      return true;
    },
  );
}

/** Registra una password sbagliata (errori di Blobs solo nei log). */
export function recordFailedLogin(ipHash: string | null, now: Date): Promise<void> {
  return withCounters(
    (store) => countFailedLogin(store, ipHash, now),
    (error) => console.error('[gift card] tentativo di accesso non contato.', error),
  );
}
