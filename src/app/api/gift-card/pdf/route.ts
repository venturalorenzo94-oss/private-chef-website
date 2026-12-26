import type { NextRequest } from 'next/server';
import { ADMIN_COOKIE, CODE_PARAM, isAdminCookie, orderSecret } from '@/lib/gift-card-admin-auth';
import { buildVoucherPdf } from '@/lib/gift-card-fulfillment';
import { loadGiftCardLogo } from '@/lib/gift-card-logo';
import { getVoucher, normalizeVoucherCode, voucherStore } from '@/lib/gift-card-vouchers';

/**
 * PDF di una gift card, per Marco (es. da inoltrare lui). Stesso controllo della pagina di
 * gestione: serve il cookie di Marco. Le gift card ancora da pagare non si scaricano.
 */
export async function GET(request: NextRequest): Promise<Response> {
  const secret = orderSecret();
  if (!secret || !isAdminCookie(request.cookies.get(ADMIN_COOKIE)?.value, secret)) {
    return new Response('Accesso non consentito', { status: 403 });
  }
  const code = normalizeVoucherCode(request.nextUrl.searchParams.get(CODE_PARAM) ?? '');
  const record = await getVoucher(await voucherStore(), code);
  if (!record) return new Response('Gift card non trovata', { status: 404 });
  if (record.status === 'pending') return new Response('Gift card non ancora pagata', { status: 409 });

  const pdf = await buildVoucherPdf(record.order, record.code, new Date(record.expires), await loadGiftCardLogo());
  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="gift-card-${record.code}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
