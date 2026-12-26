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

/** Valori del modulo così come sono, campo per campo (anche incompleti). */
export type VoucherDraft = Partial<Record<string, string>>;

export interface VoucherPreviewProps {
  lang: Locale;
  draft: VoucherDraft;
  content: Dictionary['giftCard'];
  /** Titolo sopra la gift card; predefinito «Anteprima della tua gift card». */
  label?: string;
  /** Immagine caricata subito (anteprima in cima); `false` per quella di riepilogo, più in basso. */
  preload?: boolean;
}

/** Grafica di ogni pacchetto: nome e menù sono già stampati, si scrivono solo nomi e scadenza. */
const ART: Record<GiftCardPackage, StaticImageData> = {
  essential: essentialArt,
  signature: signatureArt,
  prestige: prestigeArt,
};

// Data di oggi letta solo nel browser: la pagina è generata in Build, quindi lato server
// (e nel primo render) la scadenza resta vuota, senza differenze di idratazione.
const subscribe = () => () => {};
const getToday = () => new Date().toDateString();
const getServerToday = () => '';

const freeText = (value: string | undefined) => printableText(value ?? '').slice(0, 100);

/**
 * Anteprima della gift card, aggiornata mentre si compila il modulo: la grafica del pacchetto
 * scelto (Essential, Signature, Prestige) con scritti sopra mittente (DA), destinatario (PER) e
 * data di scadenza. Le posizioni sono in pixel della grafica (945×623) convertiti in percentuali
 * nel CSS. Finché i nomi non sono scritti i riquadri restano vuoti. Decorativa per i lettori di schermo:
 * le informazioni sono già nei campi del modulo.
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
