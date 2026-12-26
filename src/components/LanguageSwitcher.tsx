import Link from 'next/link';
import { locales, type Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import { pagePath, type PageKey } from '@/lib/i18n/paths';
import styles from './LanguageSwitcher.module.css';

export interface LanguageSwitcherProps {
  /** Lingua della pagina corrente. */
  lang: Locale;
  /** Pagina corrente: il link porta alla stessa pagina nell'altra lingua. */
  page: PageKey;
  /** Etichette del Selettore_Lingua nella lingua corrente. */
  labels: Dictionary['languageSwitcher'];
}

/**
 * Selettore_Lingua: la lingua attiva è uno `<span aria-current="true">` evidenziato, l'altra
 * un link alla stessa pagina nell'altra lingua (gli slug sono localizzati, es. preventivo/quote).
 * `labels.switchTo` è scritto nella lingua corrente e inizia con il codice visibile,
 * perciò `lang` dell'altra lingua è solo sullo span del codice, non sull'intero link.
 */
export function LanguageSwitcher({ lang, page, labels }: LanguageSwitcherProps) {
  return (
    <nav aria-label={labels.navLabel}>
      <ul className={styles.list}>
        {locales.map((locale) => {
          const code = locale.toUpperCase();
          return (
            <li key={locale}>
              {locale === lang ? (
                <span className={`${styles.option} ${styles.active}`} aria-current="true">
                  {code}
                </span>
              ) : (
                <Link
                  className={styles.option}
                  href={pagePath(locale, page)}
                  hrefLang={locale}
                  aria-label={labels.switchTo}
                >
                  <span lang={locale}>{code}</span>
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
