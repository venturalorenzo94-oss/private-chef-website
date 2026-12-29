import { headers } from 'next/headers';
import { ipKey } from './gift-card-limits';

/**
 * Hash of the requester's IP, for the limits (never the plain address). Netlify passes it in
 * `x-nf-client-connection-ip`, which the client cannot forge; the other headers only apply outside
 * Netlify (development). `null` if missing: only the total limits apply.
 */
export async function clientIpHash(salt: string): Promise<string | null> {
  const list = await headers();
  const ip =
    list.get('x-nf-client-connection-ip') ?? list.get('x-forwarded-for')?.split(',')[0]?.trim() ?? list.get('x-real-ip');
  return ip ? ipKey(ip, salt) : null;
}
