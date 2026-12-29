import Link from 'next/link';
import { locales, type Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import { pagePath, type PageKey } from '@/lib/i18n/paths';
import styles from './LanguageSwitcher.module.css';

export interface LanguageSwitcherProps {
  /** Language of the current page. */
  lang: Locale;
  /** Current page: the link leads to the same page in the other language. */
  page: PageKey;
  /** Language switcher labels in the current language. */
  labels: Dictionary['languageSwitcher'];
}

/**
 * Language switcher: the active language is a highlighted `<span aria-current="true">`, the other
 * one a link to the same page in the other language (slugs are localized, e.g. preventivo/quote).
 * `labels.switchTo` is written in the current language and starts with the visible code, so the
 * other language's `lang` is only on the span with the code, not on the whole link.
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
