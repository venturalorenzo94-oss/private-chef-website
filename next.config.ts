import type { NextConfig } from 'next';
import { resolveBaseUrl } from '@/lib/site-url';

// Valida l'URL_Base al caricamento della configurazione: un `SITE_URL`
// non valido fa fallire `next build` con il messaggio dell'errore.
resolveBaseUrl(process.env.SITE_URL);

const isDev = process.env.NODE_ENV === 'development';

/**
 * Content Security Policy senza nonce, così le pagine restano statiche (con i nonce ogni pagina
 * verrebbe generata a ogni richiesta). Script e stili inline restano permessi perché Next.js li usa
 * per l'idratazione; tutto il resto è limitato al sito, più:
 * - Photon (komoot), per i suggerimenti degli indirizzi;
 * - Stripe Checkout come destinazione dei moduli (pagamento senza JavaScript).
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
  // Ai siti esterni arriva solo il dominio, mai il percorso con i parametri.
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  // Solo HTTPS per un anno (senza sottodomini: potrebbero non essere tutti in HTTPS).
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
];

/** Pagine e download riservati a Marco: mai in cache né nei motori di ricerca. */
const privateHeaders = [
  { key: 'Cache-Control', value: 'private, no-store' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];

const nextConfig: NextConfig = {
  // Logo e grafiche dei pacchetti del PDF della gift card vengono letti da disco: nel webhook di
  // Stripe, nel download del PDF e nella pagina di gestione delle gift card.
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
    // Necessario perché il root layout è il segmento dinamico `[lang]`:
    // `src/app/global-not-found.tsx` gestisce gli URL non corrispondenti.
    globalNotFound: true,
  },
};
export default nextConfig;
