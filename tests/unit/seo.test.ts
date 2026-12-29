import { describe, expect, it } from 'vitest';
import { en } from '@/lib/i18n/dictionaries/en';
import { it as itDict } from '@/lib/i18n/dictionaries/it';
import { buildPageMetadata, buildRobots, buildSitemap } from '@/lib/seo';
import { absoluteUrl, DEFAULT_BASE_URL, resolveBaseUrl } from '@/lib/site-url';

const BASE = 'https://www.example.com';

describe('resolveBaseUrl', () => {
  it('uses the local site without a value', () => {
    expect(resolveBaseUrl(undefined)).toBe(DEFAULT_BASE_URL);
    expect(resolveBaseUrl('   ')).toBe(DEFAULT_BASE_URL);
  });

  it('normalizes: no trailing slashes, query or fragment', () => {
    expect(resolveBaseUrl(' https://www.example.com/// ')).toBe(BASE);
    expect(resolveBaseUrl('https://www.example.com/sito/?a=1#x')).toBe(`${BASE}/sito`);
  });

  it('rejects relative URLs or schemes other than http(s)', () => {
    expect(() => resolveBaseUrl('www.example.com')).toThrow(/Invalid base URL/);
    expect(() => resolveBaseUrl('ftp://example.com')).toThrow(/Invalid base URL/);
    expect(() => resolveBaseUrl('javascript:alert(1)')).toThrow(/Invalid base URL/);
  });

  it('absoluteUrl joins base and path with a single slash', () => {
    expect(absoluteUrl(`${BASE}/`, '/it')).toBe(`${BASE}/it`);
    expect(absoluteUrl(BASE, 'sitemap.xml')).toBe(`${BASE}/sitemap.xml`);
  });
});

describe('SEO metadata', () => {
  it('every page has a canonical in its language and hreflang alternates with x-default', () => {
    const meta = buildPageMetadata('en', 'quote', en, BASE);
    expect(meta.title).toBe(en.meta.quote.title);
    expect(meta.alternates?.canonical).toBe(`${BASE}/en/quote`);
    expect(meta.alternates?.languages).toEqual({
      it: `${BASE}/it/preventivo`,
      en: `${BASE}/en/quote`,
      'x-default': `${BASE}/it/preventivo`,
    });
  });

  it('Open Graph uses absolute URLs and the page language', () => {
    const og = buildPageMetadata('it', 'home', itDict, BASE).openGraph as Record<string, unknown>;
    expect(og.url).toBe(`${BASE}/it`);
    expect(og.locale).toBe('it_IT');
    expect(og.images).toEqual([{ url: `${BASE}/og-image.png`, width: 1200, height: 630 }]);
  });

  it('the sitemap has one entry per page and language, each with the alternates', () => {
    const sitemap = buildSitemap(BASE);
    const urls = sitemap.map((entry) => entry.url);
    expect(urls).toContain(`${BASE}/it/gift-card`);
    expect(urls).toContain(`${BASE}/en/private-dinner`);
    expect(new Set(urls).size).toBe(urls.length);
    for (const entry of sitemap) expect(Object.keys(entry.alternates?.languages ?? {})).toEqual(['it', 'en']);
  });

  it('robots excludes the APIs and the management page, and points to the sitemap', () => {
    expect(buildRobots(BASE)).toEqual({
      rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/it/gestione-gift-card'] },
      sitemap: `${BASE}/sitemap.xml`,
    });
  });
});
