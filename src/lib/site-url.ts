// Risoluzione e validazione dell'URL_Base del sito.
// Il modulo non ha import: viene caricato anche da `next.config.ts`,
// fuori dal bundler dell'applicazione.

/** Nome della variabile d'ambiente che contiene l'URL_Base. */
export const SITE_URL_ENV = 'SITE_URL';

/** URL_Base usato quando `SITE_URL` è assente o vuota. */
export const DEFAULT_BASE_URL = 'http://localhost:3000';

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

function stripTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, '');
}

function invalidBaseUrlError(raw: string): Error {
  return new Error(
    `URL_Base non valido: ${SITE_URL_ENV}="${raw}". Usare un URL assoluto http(s), es. https://www.example.com`,
  );
}

/**
 * Restituisce l'URL_Base normalizzato (`origin + pathname`, senza barre finali;
 * query e frammento vengono scartati).
 * - `undefined`, stringa vuota o solo spazi → `DEFAULT_BASE_URL`.
 * - URL non assoluto o con schema diverso da http/https → lancia un `Error`.
 */
export function resolveBaseUrl(raw: string | undefined): string {
  if (raw === undefined || raw.trim() === '') {
    return DEFAULT_BASE_URL;
  }

  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw invalidBaseUrlError(raw);
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw invalidBaseUrlError(raw);
  }

  return stripTrailingSlashes(parsed.origin + parsed.pathname);
}

/**
 * Unisce `base` e `path` con una sola `/`: rimuove le barre finali da `base`
 * e quelle iniziali da `path`.
 */
export function absoluteUrl(base: string, path: string): string {
  return `${stripTrailingSlashes(base)}/${path.replace(/^\/+/, '')}`;
}

/** URL_Base derivato da `process.env.SITE_URL`. */
export function getBaseUrl(): string {
  return resolveBaseUrl(process.env[SITE_URL_ENV]);
}
