import Link from 'next/link';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import { pagePath, servicePages, type ServicePageKey } from '@/lib/i18n/paths';
import { GoldRule } from '../motion/GoldRule';
import { QuoteForm } from './QuoteForm';
import styles from './QuotePage.module.css';

export interface QuotePageProps {
  lang: Locale;
  dict: Dictionary;
}

/** Pagina Preventivo: intestazione e modulo in 8 sezioni (dal modulo PDF). */
export function QuotePage({ lang, dict }: Readonly<QuotePageProps>) {
  const content = dict.quote;
  const serviceNames = Object.fromEntries(
    servicePages.map((service) => [service, dict.servicePage.pages[service].title]),
  ) as Record<ServicePageKey, string>;

  return (
    <section className={`band ${styles.page} ${styles.column}`}>
      <div className="wrap">
        <Link className="back" href={pagePath(lang, 'home')}>
          {dict.backHome}
        </Link>
        {/* Ingresso solo CSS: il titolo è visibile all'apertura e non attende il JavaScript. */}
        <div className={`${styles.head} enter`}>
          <span className="eyebrow">{content.eyebrow}</span>
          <h1 className={styles.title}>{content.title}</h1>
          <GoldRule delay={0.4} />
          <p className="lede">{content.lede}</p>
        </div>
        <QuoteForm
          lang={lang}
          content={content}
          formulas={dict.servicePage.menus}
          serviceNames={serviceNames}
          whatsappPhone={dict.footer.phone}
          email={dict.footer.email}
        />
      </div>
    </section>
  );
}
