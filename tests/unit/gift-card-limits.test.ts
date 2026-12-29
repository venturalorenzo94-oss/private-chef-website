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

describe('bank transfer / TWINT order limit', () => {
  it('at most 3 orders a day from the same address, available again the next day', async () => {
    const store = memoryStore();
    for (let i = 0; i < MAX_ORDERS_PER_IP_PER_DAY; i++) {
      expect(await checkAndCountOrder(store, 'ip-a', today)).toBe('ok');
    }
    expect(await checkAndCountOrder(store, 'ip-a', today)).toBe('ip-limit');
    // Another address can still order, and the next day the count restarts.
    expect(await checkAndCountOrder(store, 'ip-b', today)).toBe('ok');
    expect(await checkAndCountOrder(store, 'ip-a', tomorrow)).toBe('ok');
  });

  it('at most 30 orders a day in total, even from different addresses', async () => {
    const store = memoryStore();
    for (let i = 0; i < MAX_ORDERS_PER_DAY; i++) {
      expect(await checkAndCountOrder(store, `ip-${i}`, today)).toBe('ok');
    }
    expect(await checkAndCountOrder(store, 'ip-nuovo', today)).toBe('daily-limit');
    expect(await checkAndCountOrder(store, null, today)).toBe('daily-limit');
  });

  it('a rejected order does not count towards the limit', async () => {
    const store = memoryStore();
    for (let i = 0; i < 5; i++) await checkAndCountOrder(store, 'ip-a', today);
    expect(await store.get('2026-12-20/all')).toBe(MAX_ORDERS_PER_IP_PER_DAY);
  });

  it('does not store the IP address in plain text', () => {
    const key = ipKey('203.0.113.7', 'segreto');
    expect(key).toMatch(/^[0-9a-f]{32}$/);
    expect(key).not.toContain('203');
    expect(ipKey('203.0.113.7', 'altro')).not.toBe(key);
  });
});

describe('anti-bot trap', () => {
  const form = (fields: Record<string, string>) => {
    const data = new FormData();
    for (const [name, value] of Object.entries(fields)) data.set(name, value);
    return data;
  };

  it('lets through anyone who fills in the form normally', () => {
    expect(isLikelyBot(form({ [HONEYPOT_FIELD]: '', [ELAPSED_FIELD]: '45000' }))).toBe(false);
  });

  it('stops anyone who fills in the hidden field, submits within moments or without a time', () => {
    expect(isLikelyBot(form({ [HONEYPOT_FIELD]: 'https://spam.example', [ELAPSED_FIELD]: '45000' }))).toBe(true);
    expect(isLikelyBot(form({ [HONEYPOT_FIELD]: '', [ELAPSED_FIELD]: '800' }))).toBe(true);
    expect(isLikelyBot(form({}))).toBe(true);
  });
});

describe('limit on wrong passwords for Marco', () => {
  const now = new Date('2026-12-20T10:15:00Z');
  const nextHour = new Date('2026-12-20T11:00:00Z');

  it('after 5 errors from the same address blocks it for the hour, not other addresses', async () => {
    const store = memoryStore();
    for (let i = 0; i < MAX_FAILED_LOGINS_PER_IP_PER_HOUR; i++) {
      expect(await isLoginBlocked(store, 'ip-a', now)).toBe(false);
      await countFailedLogin(store, 'ip-a', now);
    }
    expect(await isLoginBlocked(store, 'ip-a', now)).toBe(true);
    expect(await isLoginBlocked(store, 'ip-b', now)).toBe(false);
    expect(await isLoginBlocked(store, 'ip-a', nextHour)).toBe(false);
  });

  it('also blocks attempts from many different addresses', async () => {
    const store = memoryStore();
    for (let i = 0; i < MAX_FAILED_LOGINS_PER_HOUR; i++) await countFailedLogin(store, `ip-${i}`, now);
    expect(await isLoginBlocked(store, 'ip-nuovo', now)).toBe(true);
    expect(await isLoginBlocked(store, null, now)).toBe(true);
  });
});
