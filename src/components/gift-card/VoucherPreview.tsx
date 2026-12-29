'use client';

import Image, { type StaticImageData } from 'next/image';
import { useSyncExternalStore } from 'react';
import essentialArt from '@assets/giftcard-essential.webp';
import prestigeArt from '@assets/giftcard-prestige.webp';
import signatureArt from '@assets/giftcard-signature.webp';
import { isGiftCardPackage, voucherExpiry, type GiftCardPackage } from '@/lib/gift-cards';
import { formatVoucherDate, printableText } from '@/lib/gift-card-voucher';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import styles from './VoucherPreview.module.css';

/** Form values as they are, field by field (even incomplete). */
export type VoucherDraft = Partial<Record<string, string>>;

export interface VoucherPreviewProps {
  lang: Locale;
  draft: VoucherDraft;
  content: Dictionary['giftCard'];
  /** Title above the gift card; defaults to the "Preview of your gift card" text. */
  label?: string;
  /** Image loaded immediately (preview at the top); `false` for the summary one, further down. */
  preload?: boolean;
}

/**
 * Artwork of each package: name and menu are already printed, only names and expiry are written.
 */
const ART: Record<GiftCardPackage, StaticImageData> = {
  essential: essentialArt,
  signature: signatureArt,
  prestige: prestigeArt,
};

// Today's date read only in the browser: the page is generated at build time, so on the server (and
// in the first render) the expiry stays empty, with no hydration mismatch.
const subscribe = () => () => {};
const getToday = () => new Date().toDateString();
const getServerToday = () => '';

const freeText = (value: string | undefined) => printableText(value ?? '').slice(0, 100);

/**
 * Gift card preview, updated while the form is filled in: the artwork of the chosen package
 * (Essential, Signature, Prestige) with the sender (FROM), recipient (TO) and expiry date written
 * on top. Positions are in artwork pixels (945×623) converted to percentages in the CSS. Until the
 * names are entered the boxes stay empty. Decorative for screen readers: the information is already
 * in the form fields.
 */
export function VoucherPreview({ lang, draft, content, label, preload = true }: Readonly<VoucherPreviewProps>) {
  const today = useSyncExternalStore(subscribe, getToday, getServerToday);
  const sample = content.preview;

  const pkg = isGiftCardPackage(draft.package ?? '') ? (draft.package as GiftCardPackage) : 'essential';
  const recipient = freeText(draft.recipientName);
  const buyer = freeText(draft.buyerName);
  const expires = today ? formatVoucherDate(voucherExpiry(new Date(today)), lang) : '';


  return (
    <div className={styles.preview} aria-hidden="true">
      <p className={`eyebrow ${styles.label}`}>{label ?? sample.label}</p>
      <div className={styles.card}>
        <Image
          src={ART[pkg]}
          alt=""
          className={styles.art}
          sizes="(max-width: 820px) 100vw, 560px"
          preload={preload}
        />
        <p className={`${styles.from} ${styles.line}`}>{buyer}</p>
        <p className={`${styles.for} ${styles.line}`}>{recipient}</p>
        <p className={styles.validity}>{expires}</p>
      </div>
    </div>
  );
}
