import { describe, expect, it } from 'vitest';
import { locales } from '@/lib/i18n/config';
import { pagePath, pages } from '@/lib/i18n/paths';

/**
 * HTTP smoke tests: real requests to a site already running or published, to check in a few seconds
 * that it responds as expected (pages, redirects, 404, security headers, SEO). They only run with
 * `SMOKE_BASE_URL`, e.g. `http://localhost:3000` or the URL of a Netlify deploy; without it they
 * are skipped and `npm test` stays fast.
 */
const BASE = process.env.SMOKE_BASE_URL?.replace(/\/$/, '');

const get = (path: string, init?: RequestInit) => fetch(`${BASE}${path}`, { redirect: 'manual', ...init });

const allPages = locales.flatMap((lang) => pages.map((page) => pagePath(lang, page)));

// Against a deployed site every request crosses the internet: more time than Vitest's default 5 s.
describe.skipIf(!BASE)(`smoke: ${BASE ?? '(SMOKE_BASE_URL not set)'}`, { timeout: 30_000 }, () => {
  it('every page, in both languages, returns 200 with HTML in the right language', async () => {
    // In parallel: one after the other, 18 pages at ~0.5 s each would take most of the timeout.
    const responses = await Promise.all(
      allPages.map(async (path) => {
        const response = await get(path);
        return { path, response, html: await response.text() };
      }),
    );
    for (const { path, response, html } of responses) {
      expect(response.status, path).toBe(200);
      expect(response.headers.get('content-type'), path).toContain('text/html');
      expect(html, path).toContain(`<html lang="${path.split('/')[1]}"`);
    }
  });

  it('the root redirects to the browser language', async () => {
    const en = await get('/', { headers: { 'accept-language': 'en-GB,en;q=0.9' } });
    expect(en.status).toBe(307);
    expect(en.headers.get('location')).toMatch(/\/en$/);
    expect(en.headers.get('vary')?.toLowerCase()).toContain('accept-language');

    const italian = await get('/', { headers: { 'accept-language': 'it-CH' } });
    expect(italian.headers.get('location')).toMatch(/\/it$/);
  });

  it('unknown URLs return 404', async () => {
    for (const path of ['/it/pagina-inesistente', '/en/preventivo', '/fr']) {
      expect((await get(path)).status, path).toBe(404);
    }
  });

  it('pages have the security headers', async () => {
    const headers = (await get('/it')).headers;
    const csp = headers.get('content-security-policy') ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(headers.get('strict-transport-security')).toMatch(/max-age=\d+/);
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('x-frame-options')).toBe('DENY');
    expect(headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
  });

  it('the gift card management page is neither cached nor indexed by search engines', async () => {
    const headers = (await get('/it/gestione-gift-card')).headers;
    expect(headers.get('cache-control')).toContain('no-store');
    expect(headers.get('x-robots-tag')).toContain('noindex');
  });

  it('the Stripe webhook rejects unsigned requests', async () => {
    const response = await get('/api/stripe/webhook', { method: 'POST', body: '{}' });
    // 400 with Stripe configured (invalid signature), 500 without keys: never an accepted event.
    expect(response.ok).toBe(false);
  });

  it('robots.txt and sitemap.xml list the site', async () => {
    const robots = await (await get('/robots.txt')).text();
    expect(robots).toMatch(/Sitemap: https?:\/\/\S+\/sitemap\.xml/);

    const sitemap = await (await get('/sitemap.xml')).text();
    for (const path of allPages) expect(sitemap, path).toContain(`${path}</loc>`);
  });
});
