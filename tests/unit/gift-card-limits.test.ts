import { describe, expect, it } from 'vitest';
import { ELAPSED_FIELD, HONEYPOT_FIELD, isLikelyBot } from '@/lib/gift-card-antibot';
import {
  checkAndCountOrder,
  countFailedLogin,
  ipKey,
  isLoginBlocked,
  MAX_FAILED_LOGINS_PER_HOUR,
  MAX_FAILED_LOGINS_PER_IP_PER_HOUR,
  MAX_ORDERS_PER_DAY,
  MAX_ORDERS_PER_IP_PER_DAY,
  memoryStore,
} from '@/lib/gift-card-limits';

const today = new Date('2026-12-20T10:00:00Z');
const tomorrow = new Date('2026-12-21T09:00:00Z');

describe('limite degli ordini con bonifico / TWINT', () => {
  it('al massimo 3 ordini al giorno dallo stesso indirizzo, di nuovo il giorno dopo', async () => {
    const store = memoryStore();
    for (let i = 0; i < MAX_ORDERS_PER_IP_PER_DAY; i++) {
      expect(await checkAndCountOrder(store, 'ip-a', today)).toBe('ok');
    }
    expect(await checkAndCountOrder(store, 'ip-a', today)).toBe('ip-limit');
    // Un altro indirizzo può ancora ordinare, e il giorno dopo si riparte.
    expect(await checkAndCountOrder(store, 'ip-b', today)).toBe('ok');
    expect(await checkAndCountOrder(store, 'ip-a', tomorrow)).toBe('ok');
  });

  it('al massimo 30 ordini al giorno in totale, anche da indirizzi diversi', async () => {
    const store = memoryStore();
    for (let i = 0; i < MAX_ORDERS_PER_DAY; i++) {
      expect(await checkAndCountOrder(store, `ip-${i}`, today)).toBe('ok');
    }
    expect(await checkAndCountOrder(store, 'ip-nuovo', today)).toBe('daily-limit');
    expect(await checkAndCountOrder(store, null, today)).toBe('daily-limit');
  });

  it('un ordine rifiutato non consuma il limite', async () => {
    const store = memoryStore();
    for (let i = 0; i < 5; i++) await checkAndCountOrder(store, 'ip-a', today);
    expect(await store.get('2026-12-20/all')).toBe(MAX_ORDERS_PER_IP_PER_DAY);
  });

  it('non salva l’indirizzo IP in chiaro', () => {
    const key = ipKey('203.0.113.7', 'segreto');
    expect(key).toMatch(/^[0-9a-f]{32}$/);
    expect(key).not.toContain('203');
    expect(ipKey('203.0.113.7', 'altro')).not.toBe(key);
  });
});

describe('trappola anti-bot', () => {
  const form = (fields: Record<string, string>) => {
    const data = new FormData();
    for (const [name, value] of Object.entries(fields)) data.set(name, value);
    return data;
  };

  it('lascia passare chi compila il modulo normalmente', () => {
    expect(isLikelyBot(form({ [HONEYPOT_FIELD]: '', [ELAPSED_FIELD]: '45000' }))).toBe(false);
  });

  it('ferma chi compila il campo nascosto, chi invia in pochi istanti o senza tempo', () => {
    expect(isLikelyBot(form({ [HONEYPOT_FIELD]: 'https://spam.example', [ELAPSED_FIELD]: '45000' }))).toBe(true);
    expect(isLikelyBot(form({ [HONEYPOT_FIELD]: '', [ELAPSED_FIELD]: '800' }))).toBe(true);
    expect(isLikelyBot(form({}))).toBe(true);
  });
});

describe('limite delle password sbagliate di Marco', () => {
  const now = new Date('2026-12-20T10:15:00Z');
  const nextHour = new Date('2026-12-20T11:00:00Z');

  it('dopo 5 errori dallo stesso indirizzo blocca per l’ora, non gli altri indirizzi', async () => {
    const store = memoryStore();
    for (let i = 0; i < MAX_FAILED_LOGINS_PER_IP_PER_HOUR; i++) {
      expect(await isLoginBlocked(store, 'ip-a', now)).toBe(false);
      await countFailedLogin(store, 'ip-a', now);
    }
    expect(await isLoginBlocked(store, 'ip-a', now)).toBe(true);
    expect(await isLoginBlocked(store, 'ip-b', now)).toBe(false);
    expect(await isLoginBlocked(store, 'ip-a', nextHour)).toBe(false);
  });

  it('blocca anche i tentativi da molti indirizzi diversi', async () => {
    const store = memoryStore();
    for (let i = 0; i < MAX_FAILED_LOGINS_PER_HOUR; i++) await countFailedLogin(store, `ip-${i}`, now);
    expect(await isLoginBlocked(store, 'ip-nuovo', now)).toBe(true);
    expect(await isLoginBlocked(store, null, now)).toBe(true);
  });
});
