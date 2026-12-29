import type { NextConfig } from 'next';
import { resolveBaseUrl } from '@/lib/site-url';

// Validates the base URL when the configuration loads: an invalid `SITE_URL` makes `next build`
// fail with the error message.
resolveBaseUrl(process.env.SITE_URL);

const isDev = process.env.NODE_ENV === 'development';

/**
 * Content Security Policy without nonces, so pages stay static (with nonces every page would be
 * generated on each request). Inline scripts and styles stay allowed because Next.js uses them for
 * hydration; everything else is limited to the site, plus:
 * - Photon (komoot), for address suggestions;
 * - Stripe Checkout as a form target (payment without JavaScript).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self' https://photon.komoot.io",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.stripe.com",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  // External sites only receive the domain, never the path with its parameters.
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  // HTTPS only for one year (without subdomains: they might not all be on HTTPS).
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
];

/** Pages and downloads reserved for Marco: never cached nor indexed by search engines. */
const privateHeaders = [
  { key: 'Cache-Control', value: 'private, no-store' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];

const nextConfig: NextConfig = {
  // The logo and package artwork of the gift card PDF are read from disk: in the Stripe webhook, in
  // the PDF download and on the gift card management page.
  outputFileTracingIncludes: {
    '/api/stripe/webhook': ['./public/apple-icon.png', './assets/images/giftcard-*.jpg'],
    '/api/gift-card/pdf': ['./public/apple-icon.png', './assets/images/giftcard-*.jpg'],
    '/[lang]/gestione-gift-card': ['./public/apple-icon.png', './assets/images/giftcard-*.jpg'],
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/:lang/gestione-gift-card', headers: privateHeaders },
      { source: '/api/gift-card/:path*', headers: privateHeaders },
    ];
  },
  experimental: {
    // Needed because the root layout is the dynamic `[lang]` segment:
    // `src/app/global-not-found.tsx` handles URLs that match no route.
    globalNotFound: true,
  },
};
export default nextConfig;
