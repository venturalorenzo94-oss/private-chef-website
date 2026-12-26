import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { GiftCardPackage } from './gift-cards';

/**
 * Logo stampato sul PDF della gift card. Letto da disco: le funzioni che lo usano lo includono
 * nel proprio bundle con `outputFileTracingIncludes` (vedi `next.config.ts`).
 */
export async function loadGiftCardLogo(): Promise<Uint8Array | undefined> {
  try {
    return await readFile(path.join(process.cwd(), 'public', 'apple-icon.png'));
  } catch {
    return undefined;
  }
}

/**
 * Grafica del pacchetto per il PDF (JPEG ritagliato sul biglietto: il PDF non accetta WebP).
 * `undefined` se il file manca: il PDF esce comunque, con la sola pagina disegnata.
 */
export async function loadGiftCardArt(pkg: GiftCardPackage): Promise<Uint8Array | undefined> {
  try {
    return await readFile(path.join(process.cwd(), 'assets', 'images', `giftcard-${pkg}.jpg`));
  } catch {
    return undefined;
  }
}
