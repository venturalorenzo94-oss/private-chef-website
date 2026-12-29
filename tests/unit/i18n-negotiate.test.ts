import { describe, expect, it } from 'vitest';
import { negotiateLocale, parseAcceptLanguage } from '@/lib/i18n/negotiate';

describe('parseAcceptLanguage', () => {
  it('reads tag, primary subtag, q and position, in lowercase', () => {
    expect(parseAcceptLanguage('en-GB,en;q=0.9, IT;q=0.5')).toEqual([
      { tag: 'en-gb', primary: 'en', q: 1, index: 0 },
      { tag: 'en', primary: 'en', q: 0.9, index: 1 },
      { tag: 'it', primary: 'it', q: 0.5, index: 2 },
    ]);
  });

  it('drops empty entries and invalid q values according to RFC 9110', () => {
    expect(parseAcceptLanguage('it;q=1.5, en;q=abc, , de;q=0.123, fr;q=0.1234')).toEqual([
      { tag: 'de', primary: 'de', q: 0.123, index: 2 },
    ]);
  });

  it('returns an empty list without a header', () => {
    expect(parseAcceptLanguage(null)).toEqual([]);
    expect(parseAcceptLanguage(undefined)).toEqual([]);
    expect(parseAcceptLanguage('')).toEqual([]);
  });
});

describe('negotiateLocale', () => {
  it('chooses the supported language with the highest q', () => {
    expect(negotiateLocale('de-DE, en;q=0.8, it;q=0.9')).toBe('it');
    expect(negotiateLocale('en-US,en;q=0.9,it;q=0.8')).toBe('en');
  });

  it('with equal q the first in the header wins', () => {
    expect(negotiateLocale('en;q=0.7, it;q=0.7')).toBe('en');
  });

  it('ignores languages with q=0 and the wildcard *', () => {
    expect(negotiateLocale('en;q=0, *')).toBe('it');
    expect(negotiateLocale('*, en;q=0.1')).toBe('en');
  });

  it('uses Italian without supported languages', () => {
    expect(negotiateLocale('de-CH, fr;q=0.9')).toBe('it');
    expect(negotiateLocale(null)).toBe('it');
  });
});
