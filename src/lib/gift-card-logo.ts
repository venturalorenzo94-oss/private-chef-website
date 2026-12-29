import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { GiftCardPackage } from './gift-cards';

/**
 * Logo printed on the gift card PDF. Read from disk: the functions that use it include it in their
 * bundle with `outputFileTracingIncludes` (see `next.config.ts`).
 */
export async function loadGiftCardLogo(): Promise<Uint8Array | undefined> {
  try {
    return await readFile(path.join(process.cwd(), 'public', 'apple-icon.png'));
  } catch {
    return undefined;
  }
}

/**
 * Package artwork for the PDF (JPEG cropped to the card: PDF does not accept WebP). `undefined` if
 * the file is missing: the PDF is still produced, with only the drawn page.
 */
export async function loadGiftCardArt(pkg: GiftCardPackage): Promise<Uint8Array | undefined> {
  try {
    return await readFile(path.join(process.cwd(), 'assets', 'images', `giftcard-${pkg}.jpg`));
  } catch {
    return undefined;
  }
}
