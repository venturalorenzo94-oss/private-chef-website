import type { StaticImageData } from 'next/image';
import cooking from '@assets/cooking.webp';
import dolci from '@assets/dolci.webp';
import polpette from '@assets/polpette.webp';
import tartare from '@assets/tartare.webp';
import tonno from '@assets/tonno.webp';
import type { ServicePageKey } from '@/lib/i18n/paths';

/** Temporary photos, one per service: to be replaced with dedicated ones. */
export const servicePhotos: Record<ServicePageKey, StaticImageData> = {
  privateChef: tartare,
  holidayChef: tonno,
  catering: polpette,
  corporateEvents: dolci,
  cookingClasses: cooking,
};
