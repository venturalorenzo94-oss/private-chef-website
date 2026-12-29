import { NextResponse, type NextRequest } from 'next/server';

import { negotiateLocale } from '@/lib/i18n/negotiate';
import { localizedPath } from '@/lib/i18n/paths';

/**
 * Redirects the root `/` to the localized path of the language negotiated from `Accept-Language`
 * (`/it` if missing or without supported languages).
 *
 * 307 (temporary) redirect because the destination depends on the request; `Vary: Accept-Language`
 * prevents a shared cache from serving everyone the same redirect.
 */
export function proxy(request: NextRequest): NextResponse {
  const locale = negotiateLocale(request.headers.get('accept-language'));
  const response = NextResponse.redirect(new URL(localizedPath(locale), request.url), 307);
  response.headers.set('Vary', 'Accept-Language');
  return response;
}

export const config = {
  matcher: '/',
};
