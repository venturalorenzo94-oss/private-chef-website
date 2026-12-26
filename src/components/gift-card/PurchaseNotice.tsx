'use client';

import { useSearchParams } from 'next/navigation';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import styles from './PurchaseNotice.module.css';

/**
 * Avviso al ritorno da Stripe con il pagamento annullato (`?acquisto=annullato`): il modulo resta
 * compilato sotto. Va dentro un `<Suspense>`: la pagina resta statica e l'avviso è reso nel browser.
 */
export function PurchaseNotice({ status }: Readonly<{ status: Dictionary['giftCard']['status'] }>) {
  // Il pagamento riuscito ha un riquadro proprio al posto del modulo (`GiftCardPicker`).
  if (useSearchParams().get('acquisto') !== 'annullato') return null;
  return (
    <p className={`${styles.notice} ${styles.cancelled}`} role="status">
      {status.cancelled}
    </p>
  );
}
