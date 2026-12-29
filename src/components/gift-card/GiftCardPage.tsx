import Link from 'next/link';
import { Suspense } from 'react';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import { pagePath } from '@/lib/i18n/paths';
import { GoldRule } from '../motion/GoldRule';
import { GiftCardPicker } from './GiftCardPicker';
import { PurchaseNotice } from './PurchaseNotice';
import styles from './GiftCardPage.module.css';

export interface GiftCardPageProps {
  lang: Locale;
  dict: Dictionary;
}

/** Gift card page: purchase form with Stripe and live preview of the gift card. */
export function GiftCardPage({ lang, dict }: Readonly<GiftCardPageProps>) {
  const content = dict.giftCard;

  return (
    <section className={`band ${styles.page}`}>
      <div className="wrap">
        <Link className="back" href={pagePath(lang, 'home')}>
          {dict.backHome}
        </Link>
        <GiftCardPicker
          lang={lang}
          content={content}
          // Read at build time: the card option only appears with Stripe configured.
          cardEnabled={Boolean(process.env.STRIPE_SECRET_KEY)}
          location={dict.quote.location}
          intro={
            // CSS-only entrance: content visible when the page opens, without waiting for
            // JavaScript.
            <div className="enter">
              <span className="eyebrow">{content.eyebrow}</span>
              <h1 className={styles.title}>{content.title}</h1>
              <GoldRule className={styles.rule} delay={0.4} />
              <p className="lede">{content.lede}</p>
              {/* Payment result read from the URL: only in the browser, the page stays static. */}
              <Suspense fallback={null}>
                <PurchaseNotice status={content.status} />
              </Suspense>
            </div>
          }
        />
      </div>
    </section>
  );
}
