import Link from 'next/link';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import { pagePath } from '@/lib/i18n/paths';
import { fill } from '@/lib/gift-card-voucher';
import styles from './PrivacyPage.module.css';

export interface PrivacyPageProps {
  lang: Locale;
  dict: Dictionary;
}

/**
 * Pagina Privacy, richiamata dal piè di pagina e dai moduli. Finché Marco non fornisce
 * l'informativa mostra un avviso evidenziato come segnaposto.
 */
export function PrivacyPage({ lang, dict }: Readonly<PrivacyPageProps>) {
  const content = dict.privacyPage;
  return (
    <section className={`band ${styles.page}`}>
      <div className="wrap">
        <Link className="back" href={pagePath(lang, 'home')}>
          {dict.backHome}
        </Link>
        <div className="enter">
          <span className="eyebrow">{content.eyebrow}</span>
          <h1 className={styles.title}>{content.title}</h1>
          <p className={styles.pending}>{fill(content.pending, { email: dict.footer.email })}</p>
        </div>
      </div>
    </section>
  );
}
