import { NextResponse, type NextRequest } from 'next/server';

import { negotiateLocale } from '@/lib/i18n/negotiate';
import { localizedPath } from '@/lib/i18n/paths';

/**
 * Reindirizza la radice `/` al Percorso_Localizzato della lingua negoziata
 * da `Accept-Language` (`/it` se assente o senza lingue supportate).
 *
 * Redirect 307 (temporaneo) perché la destinazione dipende dalla richiesta;
 * `Vary: Accept-Language` evita che una cache condivisa serva a tutti lo stesso redirect.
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
