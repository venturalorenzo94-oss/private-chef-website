'use client';

import { useSearchParams } from 'next/navigation';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import styles from './PurchaseNotice.module.css';

/**
 * Notice on returning from Stripe with the payment canceled (`?acquisto=annullato`): the form stays
 * filled in below. It goes inside a `<Suspense>`: the page stays static and the notice is rendered
 * in the browser.
 */
export function PurchaseNotice({ status }: Readonly<{ status: Dictionary['giftCard']['status'] }>) {
  // A successful payment has its own box in place of the form (`GiftCardPicker`).
  if (useSearchParams().get('acquisto') !== 'annullato') return null;
  return (
    <p className={`${styles.notice} ${styles.cancelled}`} role="status">
      {status.cancelled}
    </p>
  );
}
