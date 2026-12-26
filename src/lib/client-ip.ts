import { headers } from 'next/headers';
import { ipKey } from './gift-card-limits';

/**
 * Impronta dell'IP di chi fa la richiesta, per i limiti (mai l'indirizzo in chiaro). Netlify lo
 * passa in `x-nf-client-connection-ip`, che il client non può falsificare; le altre intestazioni
 * valgono solo fuori da Netlify (sviluppo). `null` se manca: valgono solo i limiti totali.
 */
export async function clientIpHash(salt: string): Promise<string | null> {
  const list = await headers();
  const ip =
    list.get('x-nf-client-connection-ip') ?? list.get('x-forwarded-for')?.split(',')[0]?.trim() ?? list.get('x-real-ip');
  return ip ? ipKey(ip, salt) : null;
}
