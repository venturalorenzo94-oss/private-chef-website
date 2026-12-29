// Resolution and validation of the site's base URL. The module has no imports: it is also loaded by
// `next.config.ts`, outside the application bundler.

/** Name of the environment variable that contains the base URL. */
export const SITE_URL_ENV = 'SITE_URL';

/** Base URL used when `SITE_URL` is missing or empty. */
export const DEFAULT_BASE_URL = 'http://localhost:3000';

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

function stripTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, '');
}

function invalidBaseUrlError(raw: string): Error {
  return new Error(
    `Invalid base URL: ${SITE_URL_ENV}="${raw}". Use an absolute http(s) URL, e.g. https://www.example.com`,
  );
}

/**
 * Returns the normalized base URL (`origin + pathname`, without trailing slashes; query and
 * fragment are dropped).
 * - `undefined`, empty or whitespace-only string → `DEFAULT_BASE_URL`.
 * - URL that is not absolute or has a scheme other than http/https → throws an `Error`.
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
 * Joins `base` and `path` with a single `/`: removes trailing slashes from `base` and leading ones
 * from `path`.
 */
export function absoluteUrl(base: string, path: string): string {
  return `${stripTrailingSlashes(base)}/${path.replace(/^\/+/, '')}`;
}

/** Base URL derived from `process.env.SITE_URL`. */
export function getBaseUrl(): string {
  return resolveBaseUrl(process.env[SITE_URL_ENV]);
}
